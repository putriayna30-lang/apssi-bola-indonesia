-- Migration: Sprint 14 - Competitions Foundation and Team Registrations
-- Description: Competition schema, club team registration, coach license validation, and committee review queue.

do $$
begin
	if not exists (select 1 from pg_type where typname = 'competition_format') then
		create type public.competition_format as enum ('group_and_knockout', 'full_league', 'knockout');
	end if;
	if not exists (select 1 from pg_type where typname = 'competition_status') then
		create type public.competition_status as enum ('draft', 'registration_open', 'ongoing', 'completed', 'cancelled');
	end if;
	if not exists (select 1 from pg_type where typname = 'competition_team_status') then
		create type public.competition_team_status as enum ('pending', 'approved', 'rejected', 'withdrawn');
	end if;
end;
$$;

create table if not exists public.competitions (
	id uuid primary key default gen_random_uuid(),
	organization_id uuid not null references public.organizations(id) on delete restrict,
	name text not null,
	season text not null default '2026',
	age_category_id uuid not null references public.age_categories(id) on delete restrict,
	format public.competition_format not null default 'group_and_knockout',
	min_coach_license public.coach_license_level,
	max_squad_size integer not null default 22 check (max_squad_size between 11 and 35),
	min_squad_size integer not null default 14 check (min_squad_size between 7 and max_squad_size),
	registration_start_date date not null,
	registration_end_date date not null check (registration_end_date >= registration_start_date),
	start_date date not null check (start_date >= registration_end_date),
	end_date date check (end_date is null or end_date >= start_date),
	venue text,
	city_regency text,
	description text,
	banner_url text,
	status public.competition_status not null default 'draft',
	created_by uuid references public.profiles(id) on delete set null,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index if not exists idx_competitions_org on public.competitions(organization_id);
create index if not exists idx_competitions_age_cat on public.competitions(age_category_id);
create index if not exists idx_competitions_status on public.competitions(status);

alter table public.competitions enable row level security;
revoke all on public.competitions from anon, public;
grant select on public.competitions to anon;
grant select, insert, update on public.competitions to authenticated;

do $$ begin
	if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'competitions' and policyname = 'public read published competitions') then
		create policy "public read published competitions" on public.competitions for select to anon, authenticated
		using (status in ('registration_open', 'ongoing', 'completed'));
	end if;
	if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'competitions' and policyname = 'organizers read all their competitions') then
		create policy "organizers read all their competitions" on public.competitions for select to authenticated
		using (
			exists (select 1 from public.organization_memberships om where om.organization_id = competitions.organization_id and om.user_id = (select auth.uid()) and om.status = 'active')
			or exists (select 1 from public.user_roles ur where ur.user_id = (select auth.uid()) and ur.role::text in ('pssi_provincial_admin', 'apssi_provincial_admin', 'platform_super_admin'))
		);
	end if;
	if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'competitions' and policyname = 'organizers manage competitions') then
		create policy "organizers manage competitions" on public.competitions for all to authenticated
		using (
			exists (select 1 from public.organization_memberships om where om.organization_id = competitions.organization_id and om.user_id = (select auth.uid()) and om.status = 'active' and om.position in ('Ketua', 'Pengurus', 'Sekretaris', 'Direktur Kompetisi', 'Ketua Panitia'))
			or exists (select 1 from public.user_roles ur where ur.user_id = (select auth.uid()) and ur.role::text in ('pssi_provincial_admin', 'apssi_provincial_admin', 'platform_super_admin'))
		)
		with check (
			exists (select 1 from public.organization_memberships om where om.organization_id = competitions.organization_id and om.user_id = (select auth.uid()) and om.status = 'active' and om.position in ('Ketua', 'Pengurus', 'Sekretaris', 'Direktur Kompetisi', 'Ketua Panitia'))
			or exists (select 1 from public.user_roles ur where ur.user_id = (select auth.uid()) and ur.role::text in ('pssi_provincial_admin', 'apssi_provincial_admin', 'platform_super_admin'))
		);
	end if;
end $$;

create table if not exists public.competition_teams (
	id uuid primary key default gen_random_uuid(),
	competition_id uuid not null references public.competitions(id) on delete cascade,
	team_id uuid not null references public.teams(id) on delete restrict,
	group_name text,
	status public.competition_team_status not null default 'pending',
	registered_by uuid not null references public.profiles(id),
	reviewed_by uuid references public.profiles(id),
	reviewed_at timestamptz,
	rejection_reason text,
	notes text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	constraint uq_competition_team unique (competition_id, team_id)
);

create index if not exists idx_comp_teams_competition on public.competition_teams(competition_id);
create index if not exists idx_comp_teams_team on public.competition_teams(team_id);
create index if not exists idx_comp_teams_status on public.competition_teams(status);

alter table public.competition_teams enable row level security;
revoke all on public.competition_teams from anon, public;
grant select on public.competition_teams to anon, authenticated;

do $$ begin
	if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'competition_teams' and policyname = 'public read approved competition teams') then
		create policy "public read approved competition teams" on public.competition_teams for select to anon, authenticated using (status = 'approved');
	end if;
	if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'competition_teams' and policyname = 'club managers and organizers read competition teams') then
		create policy "club managers and organizers read competition teams" on public.competition_teams for select to authenticated
		using (
			registered_by = (select auth.uid())
			or exists (select 1 from public.teams t join public.organization_memberships om on om.organization_id = t.organization_id where t.id = competition_teams.team_id and om.user_id = (select auth.uid()) and om.status = 'active')
			or exists (select 1 from public.competitions c join public.organization_memberships om on om.organization_id = c.organization_id where c.id = competition_teams.competition_id and om.user_id = (select auth.uid()) and om.status = 'active')
			or exists (select 1 from public.user_roles ur where ur.user_id = (select auth.uid()) and ur.role::text in ('pssi_provincial_admin', 'apssi_provincial_admin', 'platform_super_admin'))
		);
	end if;
end $$;

create or replace function public.create_competition(
	_organization_id uuid, _name text, _season text, _age_category_id uuid,
	_format text default 'group_and_knockout', _min_coach_license text default null,
	_max_squad_size integer default 22, _min_squad_size integer default 14,
	_registration_start_date date default current_date,
	_registration_end_date date default (current_date + interval '14 days')::date,
	_start_date date default (current_date + interval '21 days')::date,
	_end_date date default (current_date + interval '30 days')::date,
	_venue text default null, _city_regency text default null,
	_description text default null, _status text default 'registration_open'
)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
	v_caller_id uuid := auth.uid(); v_new_id uuid; v_is_authorized boolean := false;
begin
	if v_caller_id is null then raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501'; end if;
	if trim(coalesce(_name, '')) = '' then raise exception 'Nama kompetisi tidak boleh kosong.' using errcode = '22023'; end if;
	if _registration_end_date < _registration_start_date then raise exception 'Tanggal akhir pendaftaran tidak boleh sebelum tanggal mulai.' using errcode = '22023'; end if;
	if _start_date < _registration_end_date then raise exception 'Tanggal mulai kompetisi harus setelah batas akhir pendaftaran.' using errcode = '22023'; end if;

	select exists (select 1 from public.organization_memberships om where om.organization_id = _organization_id and om.user_id = v_caller_id and om.status = 'active' and om.position in ('Ketua', 'Pengurus', 'Sekretaris', 'Direktur Kompetisi', 'Ketua Panitia')) into v_is_authorized;
	if not v_is_authorized then
		select exists (select 1 from public.user_roles ur where ur.user_id = v_caller_id and ur.role::text in ('pssi_provincial_admin', 'apssi_provincial_admin', 'platform_super_admin')) into v_is_authorized;
	end if;
	if not v_is_authorized then raise exception 'Akses ditolak: Anda tidak memiliki wewenang menyelenggarakan kompetisi untuk organisasi ini.' using errcode = '42501'; end if;

	insert into public.competitions (organization_id, name, season, age_category_id, format, min_coach_license, max_squad_size, min_squad_size, registration_start_date, registration_end_date, start_date, end_date, venue, city_regency, description, status, created_by)
	values (_organization_id, trim(_name), coalesce(trim(_season), '2026'), _age_category_id, _format::public.competition_format,
		case when _min_coach_license is not null and trim(_min_coach_license) <> '' then _min_coach_license::public.coach_license_level else null end,
		coalesce(_max_squad_size, 22), coalesce(_min_squad_size, 14), _registration_start_date, _registration_end_date, _start_date, _end_date,
		trim(_venue), trim(_city_regency), trim(_description), coalesce(_status, 'registration_open')::public.competition_status, v_caller_id)
	returning id into v_new_id;

	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	values ('competitions', v_new_id, 'INSERT', jsonb_build_object('name', _name, 'organization_id', _organization_id, 'season', _season), v_caller_id);
	return v_new_id;
end;
$$;
revoke all on function public.create_competition(uuid,text,text,uuid,text,text,integer,integer,date,date,date,date,text,text,text,text) from public, anon;
grant execute on function public.create_competition(uuid,text,text,uuid,text,text,integer,integer,date,date,date,date,text,text,text,text) to authenticated;

create or replace function public.register_team_to_competition(_competition_id uuid, _team_id uuid, _notes text default null)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
	v_caller_id uuid := auth.uid(); v_comp record; v_team record; v_coach record; v_new_id uuid;
	v_is_club_manager boolean := false; v_coach_license_weight integer := 0; v_req_license_weight integer := 0;
begin
	if v_caller_id is null then raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501'; end if;
	select * into v_comp from public.competitions where id = _competition_id;
	if not found then raise exception 'Kompetisi tidak ditemukan.' using errcode = 'P0002'; end if;
	if v_comp.status <> 'registration_open' then raise exception 'Pendaftaran untuk kompetisi ini sedang ditutup atau belum dibuka.' using errcode = '22023'; end if;
	select * into v_team from public.teams where id = _team_id;
	if not found then raise exception 'Tim tidak ditemukan.' using errcode = 'P0002'; end if;

	select exists (select 1 from public.organization_memberships om where om.organization_id = v_team.organization_id and om.user_id = v_caller_id and om.status = 'active' and om.position in ('Ketua', 'Pengurus', 'Manager', 'Sekretaris', 'Kepala Sekolah', 'Pelatih Kepala')) into v_is_club_manager;
	if not v_is_club_manager then
		select exists (select 1 from public.user_roles ur where ur.user_id = v_caller_id and ur.role::text in ('platform_super_admin', 'pssi_provincial_admin')) into v_is_club_manager;
	end if;
	if not v_is_club_manager then raise exception 'Akses ditolak: Anda bukan pengurus resmi dari klub pemilik tim ini.' using errcode = '42501'; end if;
	if v_team.age_category_id <> v_comp.age_category_id then raise exception 'Kategori usia tim tidak sesuai dengan kategori usia kompetisi ini.' using errcode = '22023'; end if;
	if v_team.head_coach_user_id is null then raise exception 'Tim belum memiliki Pelatih Kepala terdaftar. Daftarkan pelatih kepala terlebih dahulu di Portal Klub.' using errcode = '22023'; end if;

	if v_comp.min_coach_license is not null then
		select * into v_coach from public.coaches where user_id = v_team.head_coach_user_id and status = 'verified';
		if not found or v_coach.highest_license is null then raise exception 'Pelatih Kepala tim belum memiliki lisensi APSSI Sulsel terverifikasi.' using errcode = '22023'; end if;
		v_coach_license_weight := case v_coach.highest_license when 'pro_afc' then 10 when 'a_afc_pssi' then 9 when 'b_afc_pssi' then 8 when 'c_afc_pssi' then 7 when 'd_national' then 6 when 'gk_level_2' then 4 when 'gk_level_1' then 3 when 'fitness_level_1' then 3 else 0 end;
		v_req_license_weight := case v_comp.min_coach_license when 'pro_afc' then 10 when 'a_afc_pssi' then 9 when 'b_afc_pssi' then 8 when 'c_afc_pssi' then 7 when 'd_national' then 6 else 0 end;
		if v_coach_license_weight < v_req_license_weight then raise exception 'Lisensi Pelatih Kepala (%) belum memenuhi syarat minimum kompetisi (%).', v_coach.highest_license, v_comp.min_coach_license using errcode = '22023'; end if;
	end if;

	if exists (select 1 from public.competition_teams where competition_id = _competition_id and team_id = _team_id) then raise exception 'Tim ini sudah terdaftar pada kompetisi yang sama.' using errcode = '23505'; end if;
	insert into public.competition_teams (competition_id, team_id, status, registered_by, notes)
	values (_competition_id, _team_id, 'pending', v_caller_id, trim(_notes)) returning id into v_new_id;
	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	values ('competition_teams', v_new_id, 'INSERT', jsonb_build_object('competition_id', _competition_id, 'team_id', _team_id, 'team_name', v_team.name), v_caller_id);
	return v_new_id;
end;
$$;
revoke all on function public.register_team_to_competition(uuid,uuid,text) from public, anon;
grant execute on function public.register_team_to_competition(uuid,uuid,text) to authenticated;

create or replace function public.review_competition_team(_competition_team_id uuid, _action text, _rejection_reason text default null, _group_name text default null)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare v_caller_id uuid := auth.uid(); v_row record; v_comp record; v_is_organizer boolean := false;
begin
	if v_caller_id is null then raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501'; end if;
	if _action not in ('approved', 'rejected') then raise exception 'Aksi tidak valid. Gunakan "approved" atau "rejected".' using errcode = '22023'; end if;
	select * into v_row from public.competition_teams where id = _competition_team_id;
	if not found then raise exception 'Pendaftaran tim tidak ditemukan.' using errcode = 'P0002'; end if;
	select * into v_comp from public.competitions where id = v_row.competition_id;
	select exists (select 1 from public.organization_memberships om where om.organization_id = v_comp.organization_id and om.user_id = v_caller_id and om.status = 'active' and om.position in ('Ketua', 'Pengurus', 'Sekretaris', 'Direktur Kompetisi', 'Ketua Panitia')) into v_is_organizer;
	if not v_is_organizer then select exists (select 1 from public.user_roles ur where ur.user_id = v_caller_id and ur.role::text in ('platform_super_admin', 'pssi_provincial_admin', 'apssi_provincial_admin')) into v_is_organizer; end if;
	if not v_is_organizer then raise exception 'Akses ditolak: Anda tidak memiliki wewenang sebagai panitia penyelenggara turnamen ini.' using errcode = '42501'; end if;
	if _action = 'rejected' and trim(coalesce(_rejection_reason, '')) = '' then raise exception 'Alasan penolakan wajib diisi bila pendaftaran ditolak.' using errcode = '22023'; end if;

	update public.competition_teams set status = _action::public.competition_team_status, reviewed_by = v_caller_id, reviewed_at = now(), rejection_reason = case when _action = 'rejected' then trim(_rejection_reason) else null end,
		group_name = case when _action = 'approved' and _group_name is not null then trim(_group_name) else group_name end, updated_at = now() where id = _competition_team_id;
	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	values ('competition_teams', _competition_team_id, 'STATUS_CHANGE', jsonb_build_object('action', _action, 'rejection_reason', _rejection_reason, 'group_name', _group_name), v_caller_id);
	return jsonb_build_object('success', true, 'status', _action);
end;
$$;
revoke all on function public.review_competition_team(uuid,text,text,text) from public, anon;
grant execute on function public.review_competition_team(uuid,text,text,text) to authenticated;

create or replace function public.get_open_competitions_for_club(_organization_id uuid)
returns table (
	competition_id uuid, competition_name text, season text, organizer_name text, organizer_kind text,
	age_category_code text, age_category_name text, format text, min_coach_license text,
	max_squad_size integer, min_squad_size integer, registration_start_date date,
	registration_end_date date, start_date date, end_date date, venue text, city_regency text,
	status text, eligible_teams_count bigint, registered_teams_count bigint
)
language sql security definer set search_path = public
as $$
	select c.id, c.name, c.season, o.name, o.kind::text, ac.code, ac.name, c.format::text,
		c.min_coach_license::text, c.max_squad_size, c.min_squad_size, c.registration_start_date,
		c.registration_end_date, c.start_date, c.end_date, c.venue, c.city_regency, c.status::text,
		count(distinct t.id) filter (where t.is_active = true), count(distinct ct.id)
	from public.competitions c
	join public.organizations o on o.id = c.organization_id
	join public.age_categories ac on ac.id = c.age_category_id
	left join public.teams t on t.organization_id = _organization_id and t.age_category_id = c.age_category_id
	left join public.competition_teams ct on ct.competition_id = c.id and ct.team_id = t.id
	where c.status = 'registration_open'
	group by c.id, o.name, o.kind, ac.code, ac.name
	order by c.registration_end_date asc, c.created_at desc;
$$;
revoke all on function public.get_open_competitions_for_club(uuid) from public, anon;
grant execute on function public.get_open_competitions_for_club(uuid) to authenticated;
