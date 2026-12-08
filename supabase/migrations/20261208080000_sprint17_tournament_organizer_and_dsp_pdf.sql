-- Migration: Sprint 17 - Tournament Organizer Portal and Match DSP PDF Export
-- Description: Match scheduling RPC, roster lock mechanism, and DSP export query.

alter table public.competition_teams
  add column if not exists is_roster_locked boolean not null default false,
  add column if not exists roster_locked_at timestamptz,
  add column if not exists roster_locked_by uuid references public.profiles(id) on delete set null;

create or replace function public.toggle_competition_team_roster_lock(
  _competition_team_id uuid,
  _locked boolean,
  _notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_comp_id uuid;
  v_team_id uuid;
  v_authorized boolean := false;
begin
  if v_caller is null then raise exception 'Tidak terautentikasi' using errcode = '42501'; end if;

  select ct.competition_id, ct.team_id
  into v_comp_id, v_team_id
  from public.competition_teams ct
  where ct.id = _competition_team_id;
  if not found then raise exception 'Tim kompetisi tidak ditemukan.' using errcode = 'P0002'; end if;

  select exists (
    select 1 from public.competitions c
    join public.organization_memberships om on om.organization_id = c.organization_id
    where c.id = v_comp_id and om.user_id = v_caller and om.status = 'active'
  ) into v_authorized;

  if not v_authorized then
    select exists (
      select 1 from public.teams t
      join public.organization_memberships om on om.organization_id = t.organization_id
      where t.id = v_team_id and om.user_id = v_caller and om.status = 'active'
    ) into v_authorized;
  end if;

  if not v_authorized then
    select exists (
      select 1 from public.user_roles ur
      where ur.user_id = v_caller
      and ur.role::text in ('platform_super_admin', 'pssi_provincial_admin', 'apssi_provincial_admin')
    ) into v_authorized;
  end if;

  if not v_authorized then raise exception 'Anda tidak memiliki wewenang untuk mengunci/membuka roster tim ini.' using errcode = '42501'; end if;

  update public.competition_teams
  set is_roster_locked = _locked,
      roster_locked_at = case when _locked then now() else null end,
      roster_locked_by = case when _locked then v_caller else null end,
      updated_at = now()
  where id = _competition_team_id;

  insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
  values ('competition_teams', _competition_team_id, 'STATUS_CHANGE', jsonb_build_object('is_roster_locked', _locked, 'notes', _notes), v_caller);

  return jsonb_build_object('success', true, 'competition_team_id', _competition_team_id, 'is_roster_locked', _locked);
end;
$$;
revoke all on function public.toggle_competition_team_roster_lock(uuid, boolean, text) from public, anon;
grant execute on function public.toggle_competition_team_roster_lock(uuid, boolean, text) to authenticated;

create or replace function public.schedule_competition_match(
  _competition_id uuid,
  _match_number integer,
  _round_name text,
  _home_team_id uuid,
  _away_team_id uuid,
  _match_date timestamptz,
  _venue text default null,
  _notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_authorized boolean := false;
  v_match_id uuid;
begin
  if v_caller is null then raise exception 'Tidak terautentikasi' using errcode = '42501'; end if;
  if _home_team_id = _away_team_id then raise exception 'Tim tuan rumah dan tim tamu tidak boleh sama.' using errcode = '22023'; end if;
  if _match_number < 1 then raise exception 'Nomor pertandingan harus lebih besar dari 0.' using errcode = '22023'; end if;

  select exists (
    select 1 from public.competitions c
    join public.organization_memberships om on om.organization_id = c.organization_id
    where c.id = _competition_id and om.user_id = v_caller and om.status = 'active'
  ) into v_authorized;

  if not v_authorized then
    select exists (
      select 1 from public.user_roles ur
      where ur.user_id = v_caller
      and ur.role::text in ('platform_super_admin', 'pssi_provincial_admin', 'apssi_provincial_admin')
    ) into v_authorized;
  end if;

  if not v_authorized then raise exception 'Hanya panitia penyelenggara yang berhak menjadwalkan pertandingan.' using errcode = '42501'; end if;

  if not exists (select 1 from public.competition_teams where id = _home_team_id and competition_id = _competition_id and status = 'approved') then
    raise exception 'Tim tuan rumah belum disetujui pada kompetisi ini.' using errcode = '22023'; end if;
  if not exists (select 1 from public.competition_teams where id = _away_team_id and competition_id = _competition_id and status = 'approved') then
    raise exception 'Tim tamu belum disetujui pada kompetisi ini.' using errcode = '22023'; end if;

  insert into public.matches (competition_id, match_number, round_name, home_team_id, away_team_id, match_date, venue, notes, created_by)
  values (_competition_id, _match_number, coalesce(nullif(_round_name, ''), 'Penyisihan'), _home_team_id, _away_team_id, _match_date, _venue, _notes, v_caller)
  returning id into v_match_id;

  return jsonb_build_object('success', true, 'match_id', v_match_id, 'match_number', _match_number);
end;
$$;
revoke all on function public.schedule_competition_match(uuid, integer, text, uuid, uuid, timestamptz, text, text) from public, anon;
grant execute on function public.schedule_competition_match(uuid, integer, text, uuid, uuid, timestamptz, text, text) to authenticated;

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
    'kta_number', co_table.kta_number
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

-- Penguncian final menghentikan penambahan pemain pada roster turnamen.
create or replace function public.add_player_to_competition_roster(_competition_team_id uuid, _player_id uuid, _jersey_number integer, _position text)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_comp_team record;
  v_comp record;
  v_team record;
  v_cat record;
  v_player record;
  v_birth_date date;
  v_player_age integer;
  v_current_squad_count integer;
  v_authorized boolean := false;
  v_roster_source public.roster_source_type := 'permanent';
  v_transfer_id uuid;
  v_new_roster_id uuid;
begin
  if v_caller is null then raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501'; end if;
  if _jersey_number < 1 or _jersey_number > 99 then raise exception 'Nomor punggung harus antara 1 dan 99.' using errcode = '22023'; end if;
  if _position not in ('GK', 'DF', 'MF', 'FW') then raise exception 'Posisi bermain tidak valid.' using errcode = '22023'; end if;

  select * into v_comp_team from public.competition_teams where id = _competition_team_id;
  if not found then raise exception 'Pendaftaran tim turnamen tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_comp_team.is_roster_locked then raise exception 'Roster tim ini telah dikunci untuk verifikasi atau turnamen.' using errcode = '42501'; end if;
  if v_comp_team.status = 'rejected' or v_comp_team.status = 'withdrawn' then raise exception 'Tidak dapat menambahkan pemain karena status pendaftaran tim tidak aktif.' using errcode = '22023'; end if;

  select * into v_comp from public.competitions where id = v_comp_team.competition_id;
  select * into v_team from public.teams where id = v_comp_team.team_id;
  select * into v_cat from public.age_categories where id = v_comp.age_category_id;

  select exists (
    select 1 from public.organization_memberships om
    where om.organization_id = v_team.organization_id and om.user_id = v_caller and om.status = 'active'
  ) into v_authorized;
  if not v_authorized then
    select exists (
      select 1 from public.user_roles ur
      where ur.user_id = v_caller and ur.role::text in ('platform_super_admin', 'pssi_provincial_admin', 'apssi_provincial_admin')
    ) into v_authorized;
  end if;
  if not v_authorized then raise exception 'Akses ditolak: Anda bukan pengurus resmi dari klub ini.' using errcode = '42501'; end if;

  select count(*) into v_current_squad_count from public.competition_rosters where competition_team_id = _competition_team_id;
  if v_current_squad_count >= v_comp.max_squad_size then raise exception 'Kuota skuad turnamen telah penuh (maksimal % pemain).', v_comp.max_squad_size using errcode = '22023'; end if;
  if exists (select 1 from public.competition_rosters where competition_team_id = _competition_team_id and jersey_number = _jersey_number) then
    raise exception 'Nomor punggung % sudah digunakan oleh pemain lain dalam tim turnamen ini.', _jersey_number using errcode = '23505';
  end if;

  select p.*, fi.status as fid_status into v_player
  from public.players p join public.football_ids fi on fi.id = p.football_id
  where p.id = _player_id;
  if not found then raise exception 'Data pemain tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_player.status <> 'active' or v_player.fid_status <> 'active' then raise exception 'Pemain belum memiliki Football ID aktif terverifikasi.' using errcode = '22023'; end if;

  select iv.birth_date into v_birth_date
  from public.identity_verifications iv
  where iv.user_id = v_player.user_id and iv.status = 'verified'
  order by iv.verified_at desc nulls last limit 1;
  if v_birth_date is null then raise exception 'Tanggal lahir terverifikasi pemain tidak ditemukan.' using errcode = '22023'; end if;

  v_player_age := extract(year from age(v_comp.start_date, v_birth_date))::integer;
  if v_cat.min_age is not null and v_player_age < v_cat.min_age then raise exception 'Usia pemain (%) tahun di bawah batas minimum kategori.', v_player_age using errcode = '22023'; end if;
  if v_cat.max_age is not null and v_player_age > v_cat.max_age then raise exception 'Usia pemain (%) tahun melampaui batas maksimum kategori.', v_player_age using errcode = '22023'; end if;

  if exists (
    select 1 from public.competition_rosters cr join public.competition_teams ct on ct.id = cr.competition_team_id
    where ct.competition_id = v_comp.id and cr.player_id = _player_id and ct.status != 'rejected'
  ) then raise exception 'Pemain ini sudah terdaftar pada skuad tim lain di kompetisi ini.' using errcode = '23505'; end if;

  if not exists (
    select 1 from public.player_registrations pr
    where pr.team_id = v_team.id and pr.player_id = _player_id and pr.status = 'approved' and pr.registration_type = 'permanent'
  ) then
    select pt.id into v_transfer_id
    from public.player_transfers pt
    where pt.player_id = _player_id and pt.to_organization_id = v_team.organization_id
      and pt.movement_type = 'loan' and pt.status = 'approved'
      and (pt.loan_start_date is null or pt.loan_start_date <= v_comp.start_date)
      and (pt.loan_end_date is null or pt.loan_end_date >= v_comp.start_date)
    order by pt.created_at desc limit 1;
    if v_transfer_id is null then raise exception 'Pemain tidak memiliki keanggotaan permanen atau peminjaman turnamen yang sah.' using errcode = '22023'; end if;
    v_roster_source := 'loan';
  end if;

  insert into public.competition_rosters (competition_team_id, player_id, jersey_number, position, roster_source, transfer_id, screening_status)
  values (_competition_team_id, _player_id, _jersey_number, _position, v_roster_source, v_transfer_id, 'pending')
  returning id into v_new_roster_id;

  insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
  values ('competition_rosters', v_new_roster_id, 'INSERT', jsonb_build_object('competition_team_id', _competition_team_id, 'player_id', _player_id, 'jersey_number', _jersey_number, 'source', v_roster_source), v_caller);

  return v_new_roster_id;
end;
$$;
revoke all on function public.add_player_to_competition_roster(uuid, uuid, integer, text) from public, anon;
grant execute on function public.add_player_to_competition_roster(uuid, uuid, integer, text) to authenticated;
