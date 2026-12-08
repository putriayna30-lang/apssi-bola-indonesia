-- Migration: Sprint 15 - Competition Rosters, Player Screening, and Squad Integrity
-- Description: Competition rosters, screening, age cut-off validation, and squad integrity.

do $$
begin
	if not exists (select 1 from pg_type where typname = 'roster_screening_status') then
		create type public.roster_screening_status as enum ('pending', 'verified', 'rejected');
	end if;
	if not exists (select 1 from pg_type where typname = 'roster_source_type') then
		create type public.roster_source_type as enum ('permanent', 'loan');
	end if;
end;
$$;

create table if not exists public.competition_rosters (
	id uuid primary key default gen_random_uuid(),
	competition_team_id uuid not null references public.competition_teams(id) on delete cascade,
	player_id uuid not null references public.players(id) on delete restrict,
	jersey_number integer not null check (jersey_number between 1 and 99),
	position text not null check (position in ('GK', 'DF', 'MF', 'FW')),
	roster_source public.roster_source_type not null default 'permanent',
	transfer_id uuid references public.player_transfers(id) on delete set null,
	screening_status public.roster_screening_status not null default 'pending',
	screening_notes text,
	screened_by uuid references public.profiles(id) on delete set null,
	screened_at timestamptz,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	constraint uq_roster_player_per_team unique (competition_team_id, player_id),
	constraint uq_roster_jersey_per_team unique (competition_team_id, jersey_number)
);

create index if not exists idx_comp_rosters_team on public.competition_rosters(competition_team_id);
create index if not exists idx_comp_rosters_player on public.competition_rosters(player_id);
create index if not exists idx_comp_rosters_status on public.competition_rosters(screening_status);

alter table public.competition_rosters enable row level security;
revoke all on public.competition_rosters from anon, public;
grant select on public.competition_rosters to anon, authenticated;
grant insert, update, delete on public.competition_rosters to authenticated;

do $$ begin
	if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'competition_rosters' and policyname = 'public read verified rosters') then
		create policy "public read verified rosters" on public.competition_rosters for select to anon, authenticated using (screening_status = 'verified');
	end if;
	if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'competition_rosters' and policyname = 'club managers and organizers read all rosters') then
		create policy "club managers and organizers read all rosters" on public.competition_rosters for select to authenticated
		using (
			exists (select 1 from public.competition_teams ct join public.teams t on t.id = ct.team_id join public.organization_memberships om on om.organization_id = t.organization_id where ct.id = competition_rosters.competition_team_id and om.user_id = (select auth.uid()) and om.status = 'active')
			or exists (select 1 from public.competition_teams ct join public.competitions c on c.id = ct.competition_id join public.organization_memberships om on om.organization_id = c.organization_id where ct.id = competition_rosters.competition_team_id and om.user_id = (select auth.uid()) and om.status = 'active')
			or exists (select 1 from public.user_roles ur where ur.user_id = (select auth.uid()) and ur.role::text in ('pssi_provincial_admin', 'apssi_provincial_admin', 'platform_super_admin'))
			or exists (select 1 from public.players p where p.id = competition_rosters.player_id and p.user_id = (select auth.uid()))
		);
	end if;
end $$;

create or replace function public.get_available_players_for_competition_roster(_competition_team_id uuid)
returns table (player_id uuid, full_name text, football_id_code text, birth_date date, player_age integer, primary_position text, current_jersey integer, roster_source text, transfer_id uuid)
language plpgsql security definer set search_path = public
as $$
declare v_comp_team record; v_comp record; v_team record; v_cat record;
begin
	if (select auth.uid()) is null then raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501'; end if;
	select * into v_comp_team from public.competition_teams where id = _competition_team_id;
	if not found then raise exception 'Tim turnamen tidak ditemukan.' using errcode = 'P0002'; end if;
	select * into v_comp from public.competitions where id = v_comp_team.competition_id;
	select * into v_team from public.teams where id = v_comp_team.team_id;
	select * into v_cat from public.age_categories where id = v_comp.age_category_id;

	return query
	with candidate_players as (
		select p.id c_player_id, prof.full_name c_full_name, fi.code c_football_id_code, iv.birth_date c_birth_date,
			extract(year from age(v_comp.start_date, iv.birth_date))::integer c_player_age, p.primary_position c_primary_position,
			pr.jersey_number c_current_jersey, 'permanent'::text c_roster_source, null::uuid c_transfer_id
		from public.player_registrations pr
		join public.players p on p.id = pr.player_id
		join public.profiles prof on prof.id = p.user_id
		join public.football_ids fi on fi.id = p.football_id
		join lateral (select iv_sub.birth_date from public.identity_verifications iv_sub where iv_sub.user_id = p.user_id and iv_sub.status = 'verified' order by iv_sub.verified_at desc nulls last limit 1) iv on true
		where pr.team_id = v_team.id and pr.status = 'approved' and pr.registration_type = 'permanent' and fi.status = 'active' and p.status = 'active'
		union all
		select p.id c_player_id, prof.full_name c_full_name, fi.code c_football_id_code, iv.birth_date c_birth_date,
			extract(year from age(v_comp.start_date, iv.birth_date))::integer c_player_age, p.primary_position c_primary_position,
			pt.target_jersey_number c_current_jersey, 'loan'::text c_roster_source, pt.id c_transfer_id
		from public.player_transfers pt
		join public.players p on p.id = pt.player_id
		join public.profiles prof on prof.id = p.user_id
		join public.football_ids fi on fi.id = p.football_id
		join lateral (select iv_sub.birth_date from public.identity_verifications iv_sub where iv_sub.user_id = p.user_id and iv_sub.status = 'verified' order by iv_sub.verified_at desc nulls last limit 1) iv on true
		where pt.to_organization_id = v_team.organization_id and pt.movement_type = 'loan' and pt.status = 'approved'
			and (pt.loan_start_date is null or pt.loan_start_date <= v_comp.start_date)
			and (pt.loan_end_date is null or pt.loan_end_date >= v_comp.start_date)
			and fi.status = 'active' and p.status = 'active'
	)
	select cp.c_player_id, cp.c_full_name, cp.c_football_id_code, cp.c_birth_date, cp.c_player_age, cp.c_primary_position, cp.c_current_jersey, cp.c_roster_source, cp.c_transfer_id
	from candidate_players cp
	where (v_cat.min_age is null or cp.c_player_age >= v_cat.min_age)
		and (v_cat.max_age is null or cp.c_player_age <= v_cat.max_age)
		and not exists (select 1 from public.competition_rosters cr where cr.competition_team_id = _competition_team_id and cr.player_id = cp.c_player_id)
		and not exists (select 1 from public.competition_rosters other_cr join public.competition_teams other_ct on other_ct.id = other_cr.competition_team_id where other_ct.competition_id = v_comp.id and other_cr.player_id = cp.c_player_id and other_ct.status != 'rejected')
	order by cp.c_full_name;
end;
$$;
revoke all on function public.get_available_players_for_competition_roster(uuid) from public, anon;
grant execute on function public.get_available_players_for_competition_roster(uuid) to authenticated;

create or replace function public.add_player_to_competition_roster(_competition_team_id uuid, _player_id uuid, _jersey_number integer, _position text)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
	v_caller_id uuid := auth.uid(); v_comp_team record; v_comp record; v_team record; v_player record; v_cat record;
	v_birth_date date; v_player_age integer; v_current_squad_count integer; v_is_club_manager boolean := false;
	v_roster_source public.roster_source_type := 'permanent'; v_transfer_id uuid := null; v_new_roster_id uuid;
begin
	if v_caller_id is null then raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501'; end if;
	if _jersey_number < 1 or _jersey_number > 99 then raise exception 'Nomor punggung harus antara 1 dan 99.' using errcode = '22023'; end if;
	if _position not in ('GK', 'DF', 'MF', 'FW') then raise exception 'Posisi bermain harus salah satu dari: GK, DF, MF, FW.' using errcode = '22023'; end if;
	select * into v_comp_team from public.competition_teams where id = _competition_team_id;
	if not found then raise exception 'Pendaftaran tim turnamen tidak ditemukan.' using errcode = 'P0002'; end if;
	if v_comp_team.status = 'rejected' or v_comp_team.status = 'withdrawn' then raise exception 'Tidak dapat menambahkan pemain karena status pendaftaran tim %.', v_comp_team.status using errcode = '22023'; end if;
	select * into v_comp from public.competitions where id = v_comp_team.competition_id;
	select * into v_team from public.teams where id = v_comp_team.team_id;
	select * into v_cat from public.age_categories where id = v_comp.age_category_id;

	select exists (select 1 from public.organization_memberships om where om.organization_id = v_team.organization_id and om.user_id = v_caller_id and om.status = 'active' and om.position in ('Ketua', 'Pengurus', 'Manager', 'Sekretaris', 'Kepala Sekolah', 'Pelatih Kepala')) into v_is_club_manager;
	if not v_is_club_manager then select exists (select 1 from public.user_roles ur where ur.user_id = v_caller_id and ur.role::text in ('platform_super_admin', 'pssi_provincial_admin')) into v_is_club_manager; end if;
	if not v_is_club_manager then raise exception 'Akses ditolak: Anda bukan pengurus resmi dari klub ini.' using errcode = '42501'; end if;

	select count(*) into v_current_squad_count from public.competition_rosters where competition_team_id = _competition_team_id;
	if v_current_squad_count >= v_comp.max_squad_size then raise exception 'Kuota skuad turnamen telah penuh (maksimal % pemain).', v_comp.max_squad_size using errcode = '22023'; end if;
	if exists (select 1 from public.competition_rosters where competition_team_id = _competition_team_id and jersey_number = _jersey_number) then raise exception 'Nomor punggung % sudah digunakan oleh pemain lain dalam tim turnamen ini.', _jersey_number using errcode = '23505'; end if;

	select p.*, fi.status as fid_status into v_player from public.players p join public.football_ids fi on fi.id = p.football_id where p.id = _player_id;
	if not found then raise exception 'Data pemain tidak ditemukan.' using errcode = 'P0002'; end if;
	if v_player.status <> 'active' or v_player.fid_status <> 'active' then raise exception 'Pemain belum memiliki Football ID aktif terverifikasi.' using errcode = '22023'; end if;

	select iv.birth_date into v_birth_date from public.identity_verifications iv where iv.user_id = v_player.user_id and iv.status = 'verified' order by iv.verified_at desc nulls last limit 1;
	if v_birth_date is null then raise exception 'Tanggal lahir terverifikasi pemain tidak ditemukan.' using errcode = '22023'; end if;
	v_player_age := extract(year from age(v_comp.start_date, v_birth_date))::integer;
	if v_cat.min_age is not null and v_player_age < v_cat.min_age then raise exception 'Usia pemain (% tahun) di bawah batas minimum kategori turnamen (% tahun).', v_player_age, v_cat.min_age using errcode = '22023'; end if;
	if v_cat.max_age is not null and v_player_age > v_cat.max_age then raise exception 'Usia pemain (% tahun) melampaui batas maksimum kategori turnamen (% tahun).', v_player_age, v_cat.max_age using errcode = '22023'; end if;

	if exists (select 1 from public.competition_rosters cr join public.competition_teams ct on ct.id = cr.competition_team_id where ct.competition_id = v_comp.id and cr.player_id = _player_id and ct.status != 'rejected') then raise exception 'Pemain ini sudah terdaftar pada skuad tim lain di kompetisi ini.' using errcode = '23505'; end if;

	if not exists (select 1 from public.player_registrations pr where pr.team_id = v_team.id and pr.player_id = _player_id and pr.status = 'approved' and pr.registration_type = 'permanent') then
		select pt.id into v_transfer_id from public.player_transfers pt where pt.player_id = _player_id and pt.to_organization_id = v_team.organization_id and pt.movement_type = 'loan' and pt.status = 'approved'
			and (pt.loan_start_date is null or pt.loan_start_date <= v_comp.start_date) and (pt.loan_end_date is null or pt.loan_end_date >= v_comp.start_date) order by pt.created_at desc limit 1;
		if v_transfer_id is null then raise exception 'Pemain bukan anggota permanen tim ini dan tidak memiliki surat rekomendasi peminjaman turnamen yang sah.' using errcode = '22023'; end if;
		v_roster_source := 'loan';
	end if;

	insert into public.competition_rosters (competition_team_id, player_id, jersey_number, position, roster_source, transfer_id, screening_status)
	values (_competition_team_id, _player_id, _jersey_number, _position, v_roster_source, v_transfer_id, 'pending') returning id into v_new_roster_id;
	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	values ('competition_rosters', v_new_roster_id, 'INSERT', jsonb_build_object('competition_team_id', _competition_team_id, 'player_id', _player_id, 'jersey_number', _jersey_number, 'source', v_roster_source), v_caller_id);
	return v_new_roster_id;
end;
$$;
revoke all on function public.add_player_to_competition_roster(uuid,uuid,integer,text) from public, anon;
grant execute on function public.add_player_to_competition_roster(uuid,uuid,integer,text) to authenticated;

create or replace function public.remove_player_from_competition_roster(_roster_id uuid)
returns boolean language plpgsql security definer set search_path = public
as $$
declare v_caller_id uuid := auth.uid(); v_roster record; v_comp_team record; v_team record; v_is_club_manager boolean := false;
begin
	if v_caller_id is null then raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501'; end if;
	select * into v_roster from public.competition_rosters where id = _roster_id;
	if not found then raise exception 'Data roster pemain tidak ditemukan.' using errcode = 'P0002'; end if;
	if v_roster.screening_status = 'verified' then raise exception 'Pemain yang telah diverifikasi/disahkan oleh panitia tidak dapat dihapus sembarangan.' using errcode = '22023'; end if;
	select * into v_comp_team from public.competition_teams where id = v_roster.competition_team_id;
	select * into v_team from public.teams where id = v_comp_team.team_id;
	select exists (select 1 from public.organization_memberships om where om.organization_id = v_team.organization_id and om.user_id = v_caller_id and om.status = 'active' and om.position in ('Ketua', 'Pengurus', 'Manager', 'Sekretaris', 'Kepala Sekolah', 'Pelatih Kepala')) into v_is_club_manager;
	if not v_is_club_manager then select exists (select 1 from public.user_roles ur where ur.user_id = v_caller_id and ur.role::text in ('platform_super_admin', 'pssi_provincial_admin')) into v_is_club_manager; end if;
	if not v_is_club_manager then raise exception 'Akses ditolak: Anda tidak memiliki wewenang mengelola tim ini.' using errcode = '42501'; end if;
	delete from public.competition_rosters where id = _roster_id;
	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by) values ('competition_rosters', _roster_id, 'DELETE', jsonb_build_object('removed_by', v_caller_id), v_caller_id);
	return true;
end;
$$;
revoke all on function public.remove_player_from_competition_roster(uuid) from public, anon;
grant execute on function public.remove_player_from_competition_roster(uuid) to authenticated;

create or replace function public.screen_competition_roster_player(_roster_id uuid, _action text, _notes text default null)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare v_caller_id uuid := auth.uid(); v_roster record; v_comp_team record; v_comp record; v_is_organizer boolean := false;
begin
	if v_caller_id is null then raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501'; end if;
	if _action not in ('verified', 'rejected') then raise exception 'Aksi tidak valid. Gunakan "verified" atau "rejected".' using errcode = '22023'; end if;
	select * into v_roster from public.competition_rosters where id = _roster_id;
	if not found then raise exception 'Data roster tidak ditemukan.' using errcode = 'P0002'; end if;
	select * into v_comp_team from public.competition_teams where id = v_roster.competition_team_id;
	select * into v_comp from public.competitions where id = v_comp_team.competition_id;
	select exists (select 1 from public.organization_memberships om where om.organization_id = v_comp.organization_id and om.user_id = v_caller_id and om.status = 'active' and om.position in ('Ketua', 'Pengurus', 'Sekretaris', 'Direktur Kompetisi', 'Ketua Panitia')) into v_is_organizer;
	if not v_is_organizer then select exists (select 1 from public.user_roles ur where ur.user_id = v_caller_id and ur.role::text in ('platform_super_admin', 'pssi_provincial_admin', 'apssi_provincial_admin')) into v_is_organizer; end if;
	if not v_is_organizer then raise exception 'Akses ditolak: Anda tidak memiliki wewenang sebagai panitia screening turnamen ini.' using errcode = '42501'; end if;
	if _action = 'rejected' and trim(coalesce(_notes, '')) = '' then raise exception 'Catatan penolakan screening wajib diisi.' using errcode = '22023'; end if;
	update public.competition_rosters set screening_status = _action::public.roster_screening_status, screening_notes = case when _action = 'rejected' then trim(_notes) else null end,
		screened_by = v_caller_id, screened_at = now(), updated_at = now() where id = _roster_id;
	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by) values ('competition_rosters', _roster_id, 'STATUS_CHANGE', jsonb_build_object('action', _action, 'notes', _notes), v_caller_id);
	return jsonb_build_object('success', true, 'status', _action);
end;
$$;
revoke all on function public.screen_competition_roster_player(uuid,text,text) from public, anon;
grant execute on function public.screen_competition_roster_player(uuid,text,text) to authenticated;

create or replace function public.get_competition_team_roster(_competition_team_id uuid)
returns table (roster_id uuid, player_id uuid, full_name text, jersey_number integer, position_name text, roster_source text, birth_date date, player_age integer, football_id_code text, screening_status text, screening_notes text, screened_at timestamptz)
language sql security definer set search_path = public
as $$
	select cr.id, p.id, prof.full_name, cr.jersey_number, cr.position, cr.roster_source::text, iv.birth_date,
		extract(year from age(c.start_date, iv.birth_date))::integer, fi.code, cr.screening_status::text, cr.screening_notes, cr.screened_at
	from public.competition_rosters cr
	join public.competition_teams ct on ct.id = cr.competition_team_id
	join public.competitions c on c.id = ct.competition_id
	join public.players p on p.id = cr.player_id
	join public.profiles prof on prof.id = p.user_id
	join public.football_ids fi on fi.id = p.football_id
	join lateral (select iv_sub.birth_date from public.identity_verifications iv_sub where iv_sub.user_id = p.user_id and iv_sub.status = 'verified' order by iv_sub.verified_at desc nulls last limit 1) iv on true
	where cr.competition_team_id = _competition_team_id
	order by cr.jersey_number;
$$;
revoke all on function public.get_competition_team_roster(uuid) from public, anon;
grant execute on function public.get_competition_team_roster(uuid) to authenticated;
