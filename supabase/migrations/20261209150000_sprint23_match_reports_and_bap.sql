-- Sprint 23: Digital Match Report & Official Match Protocol (BAP)
set check_function_bodies = off;

set search_path = public;

do $$ begin
  if not exists (select 1 from pg_type where typname = 'match_report_status') then
    create type public.match_report_status as enum ('draft', 'submitted', 'verified', 'locked');
  end if;
end $$;

create table if not exists public.match_reports (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null unique references public.matches(id) on delete cascade,
  report_number text not null unique,
  pitch_condition text not null default 'Baik' check (pitch_condition in ('Sangat Baik', 'Baik', 'Cukup', 'Buruk / Becek')),
  weather_condition text not null default 'Cerah' check (weather_condition in ('Cerah', 'Mendung', 'Hujan Ringan', 'Hujan Lebat')),
  home_fair_play_score integer not null default 10 check (home_fair_play_score between 1 and 10),
  away_fair_play_score integer not null default 10 check (away_fair_play_score between 1 and 10),
  special_incidents text,
  referee_notes text,
  commissioner_notes text,
  best_player_roster_id uuid references public.competition_rosters(id) on delete set null,
  status public.match_report_status not null default 'draft',
  submitted_by uuid references public.profiles(id) on delete set null,
  submitted_at timestamptz,
  locked_by uuid references public.profiles(id) on delete set null,
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_match_reports_match_id on public.match_reports(match_id);
create index if not exists idx_match_reports_status on public.match_reports(status);

alter table public.match_reports enable row level security;
revoke all on public.match_reports from anon, public;
grant select on public.match_reports to anon, authenticated;

do $$ begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'match_reports'
      and policyname = 'match_reports_select_public'
  ) then
    create policy "match_reports_select_public" on public.match_reports
      for select to anon, authenticated using (true);
  end if;
end $$;

create sequence if not exists public.match_report_seq;

create or replace function public.save_match_report(
  _match_id uuid,
  _pitch_condition text,
  _weather_condition text,
  _home_fair_play_score integer,
  _away_fair_play_score integer,
  _special_incidents text default null,
  _referee_notes text default null,
  _commissioner_notes text default null,
  _best_player_roster_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_match record;
  v_report_id uuid;
  v_rep_num text;
  v_year text := to_char(now(), 'YYYY');
  v_is_authorized boolean := false;
  v_curr_status public.match_report_status;
begin
  if v_caller is null then raise exception 'Tidak terautentikasi' using errcode = '42501'; end if;

  select * into v_match from public.matches where id = _match_id;
  if not found then raise exception 'Pertandingan tidak ditemukan.' using errcode = 'P0002'; end if;

  if v_match.referee_user_id = v_caller or v_match.match_commissioner_user_id = v_caller or v_match.fourth_official_user_id = v_caller then
    v_is_authorized := true;
  end if;

  if not v_is_authorized then
    select exists (
      select 1 from public.competitions c
      join public.organization_memberships om on om.organization_id = c.organization_id
      where c.id = v_match.competition_id and om.user_id = v_caller and om.status = 'active'
    ) into v_is_authorized;
  end if;

  if not v_is_authorized then
    select exists (
      select 1 from public.user_roles ur
      where ur.user_id = v_caller and ur.role::text in ('platform_super_admin', 'pssi_provincial_admin', 'apssi_provincial_admin')
    ) into v_is_authorized;
  end if;

  if not v_is_authorized then
    raise exception 'Anda tidak memiliki wewenang perangkat laga atau panitia pada pertandingan ini.' using errcode = '42501';
  end if;

  if _home_fair_play_score not between 1 and 10 or _away_fair_play_score not between 1 and 10 then
    raise exception 'Skor fair play harus bernilai 1 sampai 10.' using errcode = '22023';
  end if;

  select id, status into v_report_id, v_curr_status from public.match_reports where match_id = _match_id;
  if v_curr_status = 'locked' then
    raise exception 'Berita Acara Pertandingan telah dikunci dan tidak dapat diubah lagi.' using errcode = '22023';
  end if;

  if v_report_id is null then
    v_rep_num := 'BAP-PSSI-SS/' || v_year || '/' || lpad(nextval('public.match_report_seq')::text, 5, '0');
    insert into public.match_reports (
      match_id, report_number, pitch_condition, weather_condition,
      home_fair_play_score, away_fair_play_score, special_incidents,
      referee_notes, commissioner_notes, best_player_roster_id,
      status, submitted_by, submitted_at
    ) values (
      _match_id, v_rep_num, _pitch_condition, _weather_condition,
      _home_fair_play_score, _away_fair_play_score, _special_incidents,
      _referee_notes, _commissioner_notes, _best_player_roster_id,
      'submitted', v_caller, now()
    ) returning id into v_report_id;
  else
    update public.match_reports set
      pitch_condition = _pitch_condition,
      weather_condition = _weather_condition,
      home_fair_play_score = _home_fair_play_score,
      away_fair_play_score = _away_fair_play_score,
      special_incidents = _special_incidents,
      referee_notes = _referee_notes,
      commissioner_notes = _commissioner_notes,
      best_player_roster_id = _best_player_roster_id,
      status = 'submitted', submitted_by = v_caller, submitted_at = now(), updated_at = now()
    where id = v_report_id;
  end if;

  return jsonb_build_object('success', true, 'report_id', v_report_id, 'match_id', _match_id);
end;
$$;

grant execute on function public.save_match_report to authenticated;

create or replace function public.lock_and_finalize_match_report(
  _match_id uuid,
  _home_score integer,
  _away_score integer,
  _penalty_home integer default null,
  _penalty_away integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_match record;
  v_report record;
  v_is_authorized boolean := false;
begin
  if v_caller is null then raise exception 'Tidak terautentikasi' using errcode = '42501'; end if;
  select * into v_match from public.matches where id = _match_id;
  if not found then raise exception 'Pertandingan tidak ditemukan.' using errcode = 'P0002'; end if;

  if v_match.referee_user_id = v_caller or v_match.match_commissioner_user_id = v_caller then v_is_authorized := true; end if;

  if not v_is_authorized then
    select exists (
      select 1 from public.competitions c
      join public.organization_memberships om on om.organization_id = c.organization_id
      where c.id = v_match.competition_id and om.user_id = v_caller and om.status = 'active'
    ) into v_is_authorized;
  end if;

  if not v_is_authorized then
    select exists (
      select 1 from public.user_roles ur
      where ur.user_id = v_caller and ur.role::text in ('platform_super_admin', 'pssi_provincial_admin', 'apssi_provincial_admin')
    ) into v_is_authorized;
  end if;

  if not v_is_authorized then raise exception 'Hanya Wasit Utama, Pengawas Pertandingan, atau Panitia yang dapat mengesahkan BAP.' using errcode = '42501'; end if;

  select * into v_report from public.match_reports where match_id = _match_id;
  if not found then raise exception 'Formulir Laporan Pertandingan (BAP) harus disimpan terlebih dahulu sebelum disahkan.' using errcode = '22023'; end if;
  if v_report.status = 'locked' then raise exception 'Pertandingan dan Berita Acara ini telah dikunci sebelumnya.' using errcode = '22023'; end if;
  if _home_score < 0 or _away_score < 0 or (_penalty_home is not null and _penalty_home < 0) or (_penalty_away is not null and _penalty_away < 0) then
    raise exception 'Skor tidak boleh bernilai negatif.' using errcode = '22023';
  end if;

  update public.matches set home_score = _home_score, away_score = _away_score,
    penalty_home_score = _penalty_home, penalty_away_score = _penalty_away,
    status = 'completed', updated_at = now()
  where id = _match_id;

  update public.match_reports set status = 'locked', locked_by = v_caller, locked_at = now(), updated_at = now()
  where id = v_report.id;

  update public.referees
  set total_matches_officiated = total_matches_officiated + 1, updated_at = now()
  where user_id in (
    select unnest(array[v_match.referee_user_id, v_match.assistant_referee_1_user_id, v_match.assistant_referee_2_user_id, v_match.fourth_official_user_id])
  );

  return jsonb_build_object('success', true, 'match_id', _match_id, 'report_number', v_report.report_number, 'status', 'locked');
end;
$$;

grant execute on function public.lock_and_finalize_match_report to authenticated;

create or replace function public.get_match_bap_data(_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match jsonb;
  v_report jsonb;
  v_officials jsonb;
  v_events jsonb;
begin
  select jsonb_build_object(
    'id', m.id, 'match_number', m.match_number, 'round_name', m.round_name,
    'match_date', m.match_date, 'venue', m.venue, 'status', m.status,
    'home_score', m.home_score, 'away_score', m.away_score,
    'penalty_home_score', m.penalty_home_score, 'penalty_away_score', m.penalty_away_score,
    'competition_name', c.name, 'season', c.season,
    'age_category', coalesce(ac.name, 'Umum'), 'format', c.format,
    'home_team_name', th.name, 'home_org_name', oh.name,
    'away_team_name', ta.name, 'away_org_name', oa.name,
    'competition_id', c.id
  ) into v_match
  from public.matches m
  join public.competitions c on c.id = m.competition_id
  left join public.age_categories ac on ac.id = c.age_category_id
  join public.competition_teams cth on cth.id = m.home_team_id
  join public.teams th on th.id = cth.team_id
  join public.organizations oh on oh.id = th.organization_id
  join public.competition_teams cta on cta.id = m.away_team_id
  join public.teams ta on ta.id = cta.team_id
  join public.organizations oa on oa.id = ta.organization_id
  where m.id = _match_id;

  if v_match is null then return null; end if;

  select jsonb_build_object(
    'id', mr.id, 'report_number', mr.report_number,
    'pitch_condition', mr.pitch_condition, 'weather_condition', mr.weather_condition,
    'home_fair_play_score', mr.home_fair_play_score, 'away_fair_play_score', mr.away_fair_play_score,
    'special_incidents', mr.special_incidents, 'referee_notes', mr.referee_notes,
    'commissioner_notes', mr.commissioner_notes, 'status', mr.status,
    'submitted_at', mr.submitted_at, 'locked_at', mr.locked_at,
    'best_player_name', pbp.full_name
  ) into v_report
  from public.match_reports mr
  left join public.competition_rosters crbp on crbp.id = mr.best_player_roster_id
  left join public.players plbp on plbp.id = crbp.player_id
  left join public.profiles pbp on pbp.id = plbp.user_id
  where mr.match_id = _match_id;

  select jsonb_build_object(
    'referee_name', coalesce(pref.full_name, '-'), 'referee_reg_num', coalesce(rref.registration_number, '-'),
    'ar1_name', coalesce(par1.full_name, '-'), 'ar2_name', coalesce(par2.full_name, '-'),
    'fourth_official_name', coalesce(pfo.full_name, '-'), 'commissioner_name', coalesce(pcomm.full_name, '-')
  ) into v_officials
  from public.matches m
  left join public.profiles pref on pref.id = m.referee_user_id
  left join public.referees rref on rref.user_id = m.referee_user_id
  left join public.profiles par1 on par1.id = m.assistant_referee_1_user_id
  left join public.profiles par2 on par2.id = m.assistant_referee_2_user_id
  left join public.profiles pfo on pfo.id = m.fourth_official_user_id
  left join public.profiles pcomm on pcomm.id = m.match_commissioner_user_id
  where m.id = _match_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', me.id, 'event_type', me.event_type, 'minute', me.minute,
      'player_name', pr.full_name, 'jersey_number', cr.jersey_number,
      'team_name', t.name, 'notes', me.notes
    ) order by me.minute asc
  ), '[]'::jsonb) into v_events
  from public.match_events me
  join public.competition_rosters cr on cr.id = me.roster_id
  join public.players pl on pl.id = cr.player_id
  join public.profiles pr on pr.id = pl.user_id
  join public.competition_teams ct on ct.id = me.competition_team_id
  join public.teams t on t.id = ct.team_id
  where me.match_id = _match_id;

  return jsonb_build_object('match', v_match, 'report', coalesce(v_report, '{}'::jsonb), 'officials', v_officials, 'events', v_events);
end;
$$;

grant execute on function public.get_match_bap_data to anon, authenticated;

create or replace function public.get_referee_assigned_matches()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_matches jsonb;
begin
  if v_caller is null then raise exception 'Tidak terautentikasi' using errcode = '42501'; end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'match_id', m.id, 'match_number', m.match_number, 'round_name', m.round_name,
      'match_date', m.match_date, 'venue', m.venue, 'status', m.status,
      'home_score', m.home_score, 'away_score', m.away_score,
      'competition_id', c.id, 'competition_name', c.name,
      'home_team_name', th.name, 'away_team_name', ta.name,
      'my_role', case
        when m.referee_user_id = v_caller then 'Wasit Utama'
        when m.match_commissioner_user_id = v_caller then 'Pengawas Pertandingan'
        when m.assistant_referee_1_user_id = v_caller then 'Asisten Wasit 1'
        when m.assistant_referee_2_user_id = v_caller then 'Asisten Wasit 2'
        when m.fourth_official_user_id = v_caller then 'Wasit Cadangan'
        else 'Perangkat Laga'
      end,
      'report_status', coalesce(mr.status::text, 'not_created'),
      'report_number', mr.report_number
    ) order by m.match_date desc
  ), '[]'::jsonb) into v_matches
  from public.matches m
  join public.competitions c on c.id = m.competition_id
  join public.competition_teams cth on cth.id = m.home_team_id
  join public.teams th on th.id = cth.team_id
  join public.competition_teams cta on cta.id = m.away_team_id
  join public.teams ta on ta.id = cta.team_id
  left join public.match_reports mr on mr.match_id = m.id
  where m.referee_user_id = v_caller or m.match_commissioner_user_id = v_caller
     or m.assistant_referee_1_user_id = v_caller or m.assistant_referee_2_user_id = v_caller
     or m.fourth_official_user_id = v_caller;

  return v_matches;
end;
$$;

grant execute on function public.get_referee_assigned_matches() to authenticated;
