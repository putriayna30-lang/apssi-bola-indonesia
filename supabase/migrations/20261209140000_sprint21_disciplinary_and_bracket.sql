-- Migration: Sprint 21 - Disciplinary Engine and Knockout Bracket
-- Description: Adds knockout match fields, card accumulation checks, DSP suspension guard, and bracket RPC.

alter table public.matches
  add column if not exists knockout_round text check (knockout_round is null or knockout_round in ('round_of_16', 'quarterfinal', 'semifinal', 'third_place', 'final')),
  add column if not exists bracket_order integer check (bracket_order is null or bracket_order between 1 and 32),
  add column if not exists next_match_id uuid references public.matches(id) on delete set null;

create index if not exists idx_matches_knockout on public.matches(competition_id, knockout_round, bracket_order);

create or replace function public.check_roster_suspension(_match_id uuid, _roster_id uuid)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  v_competition_id uuid;
  v_team_id uuid;
  v_target_date timestamptz;
  v_player_name text;
  v_jersey integer;
  v_yellow_cards integer := 0;
  v_last_red_match_date timestamptz;
  v_last_yellow_match_date timestamptz;
  v_matches_played_since_red integer := 0;
  v_matches_played_since_yellow integer := 0;
begin
  select m.competition_id, m.match_date
  into v_competition_id, v_target_date
  from public.matches m where m.id = _match_id;
  if not found then
    return jsonb_build_object('is_suspended', false, 'reason', null);
  end if;

  select cr.competition_team_id, pr.full_name, cr.jersey_number
  into v_team_id, v_player_name, v_jersey
  from public.competition_rosters cr
  join public.players pl on pl.id = cr.player_id
  join public.profiles pr on pr.id = pl.user_id
  where cr.id = _roster_id;
  if not found then
    return jsonb_build_object('is_suspended', false, 'reason', null);
  end if;

  select m.match_date
  into v_last_red_match_date
  from public.match_events me
  join public.matches m on m.id = me.match_id
  where me.roster_id = _roster_id
    and m.competition_id = v_competition_id
    and m.status = 'completed'
    and me.event_type = 'red_card'
    and m.match_date < v_target_date
  order by m.match_date desc
  limit 1;

  if v_last_red_match_date is not null then
    select count(*) into v_matches_played_since_red
    from public.matches m
    where m.competition_id = v_competition_id
      and (m.home_team_id = v_team_id or m.away_team_id = v_team_id)
      and m.status = 'completed'
      and m.match_date > v_last_red_match_date
      and m.match_date < v_target_date;

    if v_matches_played_since_red = 0 then
      return jsonb_build_object('is_suspended', true, 'reason', 'Skorsing Kartu Merah Langsung pada pertandingan sebelumnya', 'player_name', v_player_name, 'jersey_number', v_jersey);
    end if;
  end if;

  select count(distinct me.match_id) into v_yellow_cards
  from public.match_events me
  join public.matches m on m.id = me.match_id
  where me.roster_id = _roster_id
    and m.competition_id = v_competition_id
    and m.status = 'completed'
    and me.event_type = 'yellow_card'
    and m.match_date < v_target_date;

  if v_yellow_cards > 0 and (v_yellow_cards % 2) = 0 then
    select m.match_date
    into v_last_yellow_match_date
    from public.match_events me
    join public.matches m on m.id = me.match_id
    where me.roster_id = _roster_id
      and m.competition_id = v_competition_id
      and m.status = 'completed'
      and me.event_type = 'yellow_card'
      and m.match_date < v_target_date
    order by m.match_date desc
    limit 1;

    select count(*) into v_matches_played_since_yellow
    from public.matches m
    where m.competition_id = v_competition_id
      and (m.home_team_id = v_team_id or m.away_team_id = v_team_id)
      and m.status = 'completed'
      and m.match_date > v_last_yellow_match_date
      and m.match_date < v_target_date;

    if v_matches_played_since_yellow = 0 then
      return jsonb_build_object('is_suspended', true, 'reason', format('Akumulasi %s Kartu Kuning', v_yellow_cards), 'player_name', v_player_name, 'jersey_number', v_jersey);
    end if;
  end if;

  return jsonb_build_object('is_suspended', false, 'reason', null, 'yellow_cards', v_yellow_cards);
end;
$$;
revoke all on function public.check_roster_suspension(uuid, uuid) from public, anon;
grant execute on function public.check_roster_suspension(uuid, uuid) to authenticated;

create or replace function public.get_team_disciplinary_status(_match_id uuid, _competition_team_id uuid)
returns table (
  roster_id uuid,
  player_name text,
  jersey_number integer,
  yellow_cards integer,
  red_cards integer,
  is_suspended boolean,
  suspension_reason text
) language plpgsql security definer set search_path = public
as $$
begin
  return query
  select
    cr.id,
    pr.full_name,
    cr.jersey_number,
    coalesce((select count(distinct me.match_id)::integer from public.match_events me join public.matches m on m.id = me.match_id where me.roster_id = cr.id and m.status = 'completed' and me.event_type = 'yellow_card'), 0),
    coalesce((select count(*)::integer from public.match_events me join public.matches m on m.id = me.match_id where me.roster_id = cr.id and m.status = 'completed' and me.event_type = 'red_card'), 0),
    coalesce((public.check_roster_suspension(_match_id, cr.id)->>'is_suspended')::boolean, false),
    public.check_roster_suspension(_match_id, cr.id)->>'reason'
  from public.competition_rosters cr
  join public.players pl on pl.id = cr.player_id
  join public.profiles pr on pr.id = pl.user_id
  where cr.competition_team_id = _competition_team_id;
end;
$$;
revoke all on function public.get_team_disciplinary_status(uuid, uuid) from public, anon;
grant execute on function public.get_team_disciplinary_status(uuid, uuid) to authenticated;

create or replace function public.submit_match_dsp(_match_id uuid, _competition_team_id uuid, _lineup jsonb)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_competition_id uuid;
  v_status public.match_status;
  v_home uuid;
  v_away uuid;
  v_starters integer;
  v_max_sub integer;
  v_authorized boolean := false;
  v_item jsonb;
  v_starter_count integer := 0;
  v_sub_count integer := 0;
  v_gk_count integer := 0;
  v_captain_count integer := 0;
  v_roster uuid;
  v_jersey integer;
  v_pos text;
  v_starter boolean;
  v_captain boolean;
  v_screening public.roster_screening_status;
  v_suspension jsonb;
begin
  if v_caller is null then raise exception 'Tidak terautentikasi' using errcode = '42501'; end if;
  select m.competition_id, m.status, m.home_team_id, m.away_team_id, c.match_player_count, c.max_substitutes
  into v_competition_id, v_status, v_home, v_away, v_starters, v_max_sub
  from public.matches m join public.competitions c on c.id = m.competition_id where m.id = _match_id;
  if not found then raise exception 'Pertandingan tidak ditemukan.' using errcode = 'P0002'; end if;
  if _competition_team_id <> v_home and _competition_team_id <> v_away then raise exception 'Tim ini tidak terdaftar pada pertandingan ini.' using errcode = '42501'; end if;
  if v_status in ('completed', 'cancelled') then raise exception 'DSP tidak dapat diubah karena pertandingan sudah selesai atau dibatalkan.' using errcode = '42501'; end if;

  select exists (
    select 1 from public.competition_teams ct
    join public.teams t on t.id = ct.team_id
    join public.organization_memberships om on om.organization_id = t.organization_id
    where ct.id = _competition_team_id and om.user_id = v_caller and om.status = 'active'
  ) into v_authorized;
  if not v_authorized then
    select exists (
      select 1 from public.competitions c
      join public.organization_memberships om on om.organization_id = c.organization_id
      where c.id = v_competition_id and om.user_id = v_caller and om.status = 'active'
    ) into v_authorized;
  end if;
  if not v_authorized then
    select exists (
      select 1 from public.user_roles ur
      where ur.user_id = v_caller and ur.role::text in ('platform_super_admin', 'pssi_provincial_admin', 'apssi_provincial_admin')
    ) into v_authorized;
  end if;
  if not v_authorized then raise exception 'Anda tidak memiliki wewenang untuk mengatur DSP tim ini.' using errcode = '42501'; end if;
  if jsonb_typeof(_lineup) is distinct from 'array' or jsonb_array_length(_lineup) = 0 then raise exception 'Daftar susunan pemain tidak boleh kosong.' using errcode = '22023'; end if;

  delete from public.match_lineups where match_id = _match_id and competition_team_id = _competition_team_id;
  for v_item in select * from jsonb_array_elements(_lineup) loop
    v_roster := nullif(v_item->>'roster_id', '')::uuid;
    v_jersey := (v_item->>'jersey_number')::integer;
    v_pos := v_item->>'position';
    v_starter := coalesce((v_item->>'is_starter')::boolean, false);
    v_captain := coalesce((v_item->>'is_captain')::boolean, false);

    if v_pos not in ('GK', 'DF', 'MF', 'FW') then raise exception 'Posisi bermain tidak valid.' using errcode = '22023'; end if;
    select screening_status into v_screening from public.competition_rosters where id = v_roster and competition_team_id = _competition_team_id;
    if not found then raise exception 'Pemain dengan ID roster % tidak terdaftar pada tim turnamen ini.', v_roster using errcode = '22023'; end if;
    if v_screening <> 'verified' then raise exception 'Pemain dengan ID roster % belum lolos screening verifikasi panitia.', v_roster using errcode = '42501'; end if;

    v_suspension := public.check_roster_suspension(_match_id, v_roster);
    if coalesce((v_suspension->>'is_suspended')::boolean, false) then
      raise exception 'Pemain % (No. Punggung %) tidak dapat dimainkan karena sedang menjalani sanksi larangan bertanding: %',
        coalesce(v_suspension->>'player_name', 'Pemain'), v_jersey, coalesce(v_suspension->>'reason', 'Sanksi Disiplin') using errcode = '42501';
    end if;

    if v_starter then
      v_starter_count := v_starter_count + 1;
      if v_pos = 'GK' then v_gk_count := v_gk_count + 1; end if;
      if v_captain then v_captain_count := v_captain_count + 1; end if;
    else
      v_sub_count := v_sub_count + 1;
      if v_captain then raise exception 'Kapten tim harus dipilih dari pemain inti (starter).' using errcode = '22023'; end if;
    end if;

    insert into public.match_lineups(match_id, competition_team_id, roster_id, jersey_number, position, is_starter, is_captain, submitted_by)
    values (_match_id, _competition_team_id, v_roster, v_jersey, v_pos, v_starter, v_captain, v_caller);
  end loop;

  if v_starter_count <> v_starters then raise exception 'Jumlah pemain inti (starter) harus tepat % orang untuk format turnamen ini (terpilih: %).', v_starters, v_starter_count using errcode = '22023'; end if;
  if v_gk_count <> 1 then raise exception 'Harus ada tepat 1 penjaga gawang (GK) di barisan pemain inti.' using errcode = '22023'; end if;
  if v_captain_count <> 1 then raise exception 'Harus ada tepat 1 kapten tim di barisan pemain inti.' using errcode = '22023'; end if;
  if v_sub_count > v_max_sub then raise exception 'Jumlah pemain cadangan (%) melebihi kuota maksimal (%) untuk kompetisi ini.', v_sub_count, v_max_sub using errcode = '22023'; end if;

  return jsonb_build_object('success', true, 'match_id', _match_id, 'competition_team_id', _competition_team_id, 'starters_count', v_starter_count, 'substitutes_count', v_sub_count);
end;
$$;
revoke all on function public.submit_match_dsp(uuid, uuid, jsonb) from public, anon;
grant execute on function public.submit_match_dsp(uuid, uuid, jsonb) to authenticated;

create or replace function public.get_competition_bracket(_competition_id uuid)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare v_result jsonb;
begin
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'match_id', m.id,
      'match_number', m.match_number,
      'round_name', m.round_name,
      'knockout_round', m.knockout_round,
      'bracket_order', m.bracket_order,
      'next_match_id', m.next_match_id,
      'match_date', m.match_date,
      'venue', m.venue,
      'status', m.status,
      'home_team_id', m.home_team_id,
      'home_team_name', coalesce(ht.name, 'TBD'),
      'home_score', m.home_score,
      'penalty_home_score', m.penalty_home_score,
      'away_team_id', m.away_team_id,
      'away_team_name', coalesce(at.name, 'TBD'),
      'away_score', m.away_score,
      'penalty_away_score', m.penalty_away_score,
      'winner_team_id', case
        when m.status = 'completed' then
          case
            when coalesce(m.home_score, 0) > coalesce(m.away_score, 0) then m.home_team_id
            when coalesce(m.away_score, 0) > coalesce(m.home_score, 0) then m.away_team_id
            when coalesce(m.penalty_home_score, 0) > coalesce(m.penalty_away_score, 0) then m.home_team_id
            when coalesce(m.penalty_away_score, 0) > coalesce(m.penalty_home_score, 0) then m.away_team_id
            else null
          end
        else null
      end
    ) order by
      case m.knockout_round
        when 'round_of_16' then 1
        when 'quarterfinal' then 2
        when 'semifinal' then 3
        when 'third_place' then 4
        when 'final' then 5
        else 6
      end,
      m.bracket_order asc nulls last,
      m.match_date asc
  ), '[]'::jsonb)
  into v_result
  from public.matches m
  left join public.competition_teams hct on hct.id = m.home_team_id
  left join public.teams ht on ht.id = hct.team_id
  left join public.competition_teams act on act.id = m.away_team_id
  left join public.teams at on at.id = act.team_id
  where m.competition_id = _competition_id
    and (m.knockout_round is not null or m.round_name ~* '(perempat|semi|final|16 besar|knockout)');
  return v_result;
end;
$$;
revoke all on function public.get_competition_bracket(uuid) from public;
grant execute on function public.get_competition_bracket(uuid) to anon, authenticated;
