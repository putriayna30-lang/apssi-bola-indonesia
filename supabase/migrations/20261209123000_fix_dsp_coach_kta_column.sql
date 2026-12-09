-- Correct Sprint 17 DSP payload to use the actual coach KTA column.
create or replace function public.get_match_dsp_print_data(
  _match_id uuid,
  _competition_team_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_header jsonb;
  v_team_info jsonb;
  v_coach_info jsonb;
  v_starters jsonb;
  v_substitutes jsonb;
begin
  select jsonb_build_object(
    'match_id', m.id,
    'match_number', m.match_number,
    'round_name', m.round_name,
    'match_date', m.match_date,
    'venue', m.venue,
    'competition_id', c.id,
    'competition_name', c.name,
    'season', c.season,
    'match_player_count', c.match_player_count,
    'match_duration_minutes', c.match_duration_minutes,
    'age_category', ac.name,
    'organizer_name', o.name,
    'home_team_name', th.name,
    'away_team_name', ta.name
  )
  into v_header
  from public.matches m
  join public.competitions c on c.id = m.competition_id
  join public.organizations o on o.id = c.organization_id
  join public.age_categories ac on ac.id = c.age_category_id
  join public.competition_teams cth on cth.id = m.home_team_id
  join public.teams th on th.id = cth.team_id
  join public.competition_teams cta on cta.id = m.away_team_id
  join public.teams ta on ta.id = cta.team_id
  where m.id = _match_id;

  if v_header is null then return null; end if;

  select jsonb_build_object(
    'competition_team_id', ct.id,
    'team_name', t.name,
    'org_name', ot.name,
    'group_name', coalesce(ct.group_name, '-'),
    'is_roster_locked', ct.is_roster_locked
  )
  into v_team_info
  from public.competition_teams ct
  join public.teams t on t.id = ct.team_id
  join public.organizations ot on ot.id = t.organization_id
  where ct.id = _competition_team_id;

  select jsonb_build_object(
    'coach_name', prof.full_name,
    'apssi_license', coalesce(cl.license_level::text, 'd_national'),
    'certificate_number', cl.certificate_number,
    'kta_number', co_table.apssi_kta_number
  )
  into v_coach_info
  from public.competition_teams ct
  join public.teams t on t.id = ct.team_id
  left join public.coaches co_table on co_table.user_id = t.head_coach_user_id
  left join public.profiles prof on prof.id = t.head_coach_user_id
  left join lateral (
    select cl_sub.license_level, cl_sub.certificate_number
    from public.coach_licenses cl_sub
    where cl_sub.coach_id = co_table.id and cl_sub.verification_status = 'verified'
    order by cl_sub.verified_at desc nulls last limit 1
  ) cl on true
  where ct.id = _competition_team_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'jersey_number', ml.jersey_number,
    'position', ml.position,
    'is_starter', ml.is_starter,
    'is_captain', ml.is_captain,
    'player_name', prof.full_name,
    'football_id_code', fi.code,
    'birth_date', iv.birth_date,
    'player_age', extract(year from age((v_header->>'match_date')::date, iv.birth_date))::integer,
    'roster_source', cr.roster_source
  ) order by ml.position = 'GK' desc, ml.jersey_number asc), '[]'::jsonb)
  into v_starters
  from public.match_lineups ml
  join public.competition_rosters cr on cr.id = ml.roster_id
  join public.players pl on pl.id = cr.player_id
  join public.profiles prof on prof.id = pl.user_id
  join public.football_ids fi on fi.id = pl.football_id
  left join lateral (
    select iv_sub.birth_date from public.identity_verifications iv_sub
    where iv_sub.user_id = pl.user_id and iv_sub.status = 'verified'
    order by iv_sub.verified_at desc nulls last limit 1
  ) iv on true
  where ml.match_id = _match_id and ml.competition_team_id = _competition_team_id and ml.is_starter = true;

  select coalesce(jsonb_agg(jsonb_build_object(
    'jersey_number', ml.jersey_number,
    'position', ml.position,
    'is_starter', ml.is_starter,
    'is_captain', ml.is_captain,
    'player_name', prof.full_name,
    'football_id_code', fi.code,
    'birth_date', iv.birth_date,
    'player_age', extract(year from age((v_header->>'match_date')::date, iv.birth_date))::integer,
    'roster_source', cr.roster_source
  ) order by ml.jersey_number asc), '[]'::jsonb)
  into v_substitutes
  from public.match_lineups ml
  join public.competition_rosters cr on cr.id = ml.roster_id
  join public.players pl on pl.id = cr.player_id
  join public.profiles prof on prof.id = pl.user_id
  join public.football_ids fi on fi.id = pl.football_id
  left join lateral (
    select iv_sub.birth_date from public.identity_verifications iv_sub
    where iv_sub.user_id = pl.user_id and iv_sub.status = 'verified'
    order by iv_sub.verified_at desc nulls last limit 1
  ) iv on true
  where ml.match_id = _match_id and ml.competition_team_id = _competition_team_id and ml.is_starter = false;

  return jsonb_build_object(
    'header', v_header,
    'team', v_team_info,
    'head_coach', v_coach_info,
    'starters', v_starters,
    'substitutes', v_substitutes
  );
end;
$$;
revoke all on function public.get_match_dsp_print_data(uuid, uuid) from public, anon;
grant execute on function public.get_match_dsp_print_data(uuid, uuid) to anon, authenticated;
