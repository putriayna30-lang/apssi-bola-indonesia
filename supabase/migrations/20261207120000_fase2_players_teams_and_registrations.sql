create table if not exists public.age_categories (
	id uuid primary key default gen_random_uuid(),
	code text not null unique,
	name text not null,
	min_age integer,
	max_age integer,
	gender text not null default 'all' check (gender in ('male', 'female', 'all')),
	is_active boolean not null default true,
	created_at timestamptz not null default now()
);
grant select on public.age_categories to anon, authenticated;
alter table public.age_categories enable row level security;
create policy "public read active age categories" on public.age_categories
for select to anon, authenticated using (is_active);

insert into public.age_categories (code, name, min_age, max_age, gender) values
	('U10', 'Grassroots U-10', 7, 10, 'all'),
	('U12', 'Danone / Usia Dini U-12', 10, 12, 'all'),
	('U13', 'Piala Soeratin U-13', 12, 13, 'male'),
	('U15', 'Piala Soeratin U-15', 13, 15, 'male'),
	('U17', 'Piala Soeratin U-17', 15, 17, 'male'),
	('U20', 'Piala Soeratin / Asprov U-20', 17, 20, 'male'),
	('SENIOR', 'Liga 3 / Amatir Senior', 18, 45, 'all')
on conflict (code) do nothing;

create table if not exists public.players (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null unique references public.profiles(id) on delete cascade,
	football_id uuid not null unique references public.football_ids(id) on delete restrict,
	primary_position text not null check (primary_position in ('GK', 'DF', 'MF', 'FW')),
	secondary_position text check (secondary_position is null or secondary_position in ('GK', 'DF', 'MF', 'FW')),
	preferred_foot text check (preferred_foot is null or preferred_foot in ('left', 'right', 'both')),
	height_cm integer check (height_cm is null or (height_cm between 100 and 230)),
	weight_kg integer check (weight_kg is null or (weight_kg between 25 and 150)),
	bio text,
	status text not null default 'active' check (status in ('active', 'inactive', 'suspended')),
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create index if not exists players_user_idx on public.players(user_id);
create index if not exists players_football_id_idx on public.players(football_id);
revoke all on public.players from anon;
grant select, insert, update on public.players to authenticated;
alter table public.players enable row level security;
create policy "players read self or guardian" on public.players
for select to authenticated
using (
	user_id = (select auth.uid())
	or exists (
		select 1 from public.player_guardians pg
		where pg.player_id = players.user_id
			and pg.guardian_user_id = (select auth.uid())
			and pg.verification_status = 'verified'
	)
	or exists (
		select 1 from public.user_roles ur
		where ur.user_id = (select auth.uid())
			and ur.role in ('pssi_provincial_admin', 'apssi_provincial_admin', 'platform_super_admin')
	)
);
create policy "players update self" on public.players
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create table if not exists public.teams (
	id uuid primary key default gen_random_uuid(),
	organization_id uuid not null references public.organizations(id) on delete cascade,
	age_category_id uuid not null references public.age_categories(id) on delete restrict,
	name text not null,
	gender text not null default 'male' check (gender in ('male', 'female', 'mixed')),
	head_coach_user_id uuid references public.profiles(id) on delete set null,
	is_active boolean not null default true,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	unique (organization_id, name)
);
create index if not exists teams_org_idx on public.teams(organization_id);
revoke all on public.teams from anon;
grant select on public.teams to anon, authenticated;
grant insert, update on public.teams to authenticated;
alter table public.teams enable row level security;
create policy "teams read public" on public.teams
for select to anon, authenticated using (is_active);
create policy "teams manage by club manager" on public.teams
for all to authenticated
using (
	exists (
		select 1 from public.organization_memberships om
		where om.organization_id = teams.organization_id
			and om.user_id = (select auth.uid())
			and om.status = 'active'
			and om.position in ('Ketua', 'Pengurus', 'Manager', 'Sekretaris', 'Kepala Sekolah', 'Pelatih Kepala')
	)
	or exists (
		select 1 from public.user_roles ur
		where ur.user_id = (select auth.uid())
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin', 'platform_super_admin')
	)
);

create table if not exists public.player_registrations (
	id uuid primary key default gen_random_uuid(),
	team_id uuid not null references public.teams(id) on delete cascade,
	player_id uuid not null references public.players(id) on delete cascade,
	jersey_number integer check (jersey_number is null or (jersey_number between 1 and 99)),
	position text check (position in ('GK', 'DF', 'MF', 'FW')),
	status text not null default 'pending' check (status in ('draft', 'pending', 'approved', 'rejected', 'transferred', 'released')),
	registered_at timestamptz not null default now(),
	approved_at timestamptz,
	approved_by uuid references public.profiles(id),
	guardian_consent_id uuid references public.consents(id),
	notes text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	unique (team_id, player_id, status)
);
create index if not exists player_reg_team_idx on public.player_registrations(team_id, status);
create index if not exists player_reg_player_idx on public.player_registrations(player_id);
revoke all on public.player_registrations from anon;
grant select, insert, update on public.player_registrations to authenticated;
alter table public.player_registrations enable row level security;
create policy "player registrations read policy" on public.player_registrations
for select to authenticated
using (
	exists (
		select 1 from public.players p
		where p.id = player_registrations.player_id
			and (
				p.user_id = (select auth.uid())
				or exists (
					select 1 from public.player_guardians pg
					where pg.player_id = p.user_id
						and pg.guardian_user_id = (select auth.uid())
				)
			)
	)
	or exists (
		select 1 from public.teams t
		join public.organization_memberships om on om.organization_id = t.organization_id
		where t.id = player_registrations.team_id
			and om.user_id = (select auth.uid())
			and om.status = 'active'
	)
	or exists (
		select 1 from public.user_roles ur
		where ur.user_id = (select auth.uid())
			and ur.role in ('pssi_provincial_admin', 'apssi_provincial_admin', 'platform_super_admin')
	)
);

create or replace function public.register_player_to_team(
	_team_id uuid,
	_user_id uuid,
	_jersey_number integer default null,
	_position text default null,
	_guardian_consent_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_team public.teams%rowtype;
	v_category public.age_categories%rowtype;
	v_fid public.football_ids%rowtype;
	v_player public.players%rowtype;
	v_birth_date date;
	v_age integer;
	v_consent public.consents%rowtype;
	v_registration_id uuid;
	v_is_manager boolean;
	v_is_guardian boolean;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _jersey_number is not null and (_jersey_number < 1 or _jersey_number > 99) then
		raise exception 'Nomor punggung harus antara 1 sampai 99.' using errcode = '22023';
	end if;
	if _position is not null and _position not in ('GK', 'DF', 'MF', 'FW') then
		raise exception 'Posisi pemain tidak valid.' using errcode = '22023';
	end if;

	select * into v_team from public.teams where id = _team_id and is_active for update;
	if not found then
		raise exception 'Tim tidak ditemukan atau tidak aktif.' using errcode = '22023';
	end if;
	select * into v_category from public.age_categories where id = v_team.age_category_id and is_active;
	if not found then
		raise exception 'Kategori umur tidak tersedia.' using errcode = '22023';
	end if;

	v_is_manager := exists (
		select 1 from public.organization_memberships om
		where om.organization_id = v_team.organization_id
			and om.user_id = v_actor
			and om.status = 'active'
		and om.position in ('Ketua', 'Pengurus', 'Manager', 'Sekretaris', 'Kepala Sekolah', 'Pelatih Kepala')
	) or exists (
		select 1 from public.user_roles ur
		where ur.user_id = v_actor
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin', 'platform_super_admin')
	);
	v_is_guardian := exists (
		select 1 from public.player_guardians pg
		where pg.player_id = _user_id
			and pg.guardian_user_id = v_actor
			and pg.verification_status = 'verified'
	);
	if not (v_actor = _user_id or v_is_guardian or v_is_manager) then
		raise exception 'Tidak berwenang mendaftarkan pemain ini.' using errcode = '42501';
	end if;

	select fi.* into v_fid
	from public.football_ids fi
	where fi.user_id = _user_id and fi.status = 'active';
	if not found then
		raise exception 'Pendaftaran ditolak: Football ID pemain belum aktif.' using errcode = '42501';
	end if;

	select iv.birth_date into v_birth_date
	from public.identity_verifications iv
	where iv.user_id = _user_id and iv.status = 'verified'
	order by iv.verified_at desc nulls last
	limit 1;
	if v_birth_date is null then
		raise exception 'Tanggal lahir terverifikasi pemain tidak tersedia.' using errcode = '22023';
	end if;
	v_age := extract(year from age(current_date, v_birth_date))::integer;
	if v_category.min_age is not null and v_age < v_category.min_age then
		raise exception 'Ineligible age category: usia pemain di bawah kategori.' using errcode = '22023';
	end if;
	if v_category.max_age is not null and v_age > v_category.max_age then
		raise exception 'Ineligible age category: usia pemain melebihi batas kategori.' using errcode = '22023';
	end if;

	if v_age < 18 then
		if not exists (
			select 1 from public.player_guardians pg
			where pg.player_id = _user_id
				and pg.verification_status = 'verified'
		) then
			raise exception 'Pemain anak wajib memiliki wali terverifikasi.' using errcode = '42501';
		end if;
		if _guardian_consent_id is not null then
			select * into v_consent
			from public.consents c
			where c.id = _guardian_consent_id
				and c.user_id = _user_id
				and c.status = 'granted'
				and c.consent_type = 'child_safeguarding_guardian_consent';
			if not found then
				raise exception 'Persetujuan wali tidak valid untuk pemain ini.' using errcode = '42501';
			end if;
		end if;
	end if;

	select * into v_player from public.players where user_id = _user_id;
	if not found then
		insert into public.players (user_id, football_id, primary_position)
		values (_user_id, v_fid.id, coalesce(_position, 'MF'))
		returning * into v_player;
	end if;
	if v_player.football_id <> v_fid.id then
		raise exception 'Profil pemain tidak terikat dengan Football ID aktif yang sah.' using errcode = '42501';
	end if;

	insert into public.player_registrations (
		team_id, player_id, jersey_number, position, status, guardian_consent_id
	)
	values (
		_team_id, v_player.id, _jersey_number, coalesce(_position, v_player.primary_position), 'pending', _guardian_consent_id
	)
	returning id into v_registration_id;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'player_registrations', v_registration_id, 'PLAYER_REGISTERED',
		null,
		jsonb_build_object('team_id', _team_id, 'player_id', v_player.id, 'jersey_number', _jersey_number, 'position', coalesce(_position, v_player.primary_position)),
		v_actor
	);
	return v_registration_id;
end;
$$;
revoke all on function public.register_player_to_team(uuid, uuid, integer, text, uuid) from public, anon;
grant execute on function public.register_player_to_team(uuid, uuid, integer, text, uuid) to authenticated;

create or replace function public.approve_player_registration(
	_registration_id uuid,
	_action text,
	_jersey_number integer default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_registration public.player_registrations%rowtype;
	v_team public.teams%rowtype;
	v_authorized boolean;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _action not in ('approved', 'rejected') then
		raise exception 'Tindakan registrasi tidak valid.' using errcode = '22023';
	end if;
	if _action = 'approved' and _jersey_number is not null and (_jersey_number < 1 or _jersey_number > 99) then
		raise exception 'Nomor punggung harus antara 1 sampai 99.' using errcode = '22023';
	end if;

	select * into v_registration
	from public.player_registrations
	where id = _registration_id
	for update;
	if not found then
		raise exception 'Registrasi pemain tidak ditemukan.' using errcode = '22023';
	end if;
	select * into v_team from public.teams where id = v_registration.team_id;

	v_authorized := public.has_role(v_actor, 'platform_super_admin'::public.app_role)
		or exists (
			select 1 from public.organization_memberships om
			where om.organization_id = v_team.organization_id
				and om.user_id = v_actor
				and om.status = 'active'
				and om.position in ('Ketua', 'Pengurus', 'Manager', 'Sekretaris', 'Kepala Sekolah', 'Pelatih Kepala')
		)
		or exists (
			select 1 from public.user_roles ur
			where ur.user_id = v_actor
				and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
				and exists (
					select 1 from public.organization_memberships om
					where om.organization_id = v_team.organization_id
						and om.user_id = v_actor
						and om.status = 'active'
				)
		);
	if not v_authorized then
		raise exception 'Tidak berwenang menyetujui registrasi tim ini.' using errcode = '42501';
	end if;

	update public.player_registrations
	set status = _action,
		approved_by = v_actor,
		approved_at = now(),
		jersey_number = case when _action = 'approved' then coalesce(_jersey_number, jersey_number) else jersey_number end,
		updated_at = now()
	where id = _registration_id;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'player_registrations', _registration_id,
		case when _action = 'approved' then 'PLAYER_REGISTRATION_APPROVED' else 'PLAYER_REGISTRATION_REJECTED' end,
		jsonb_build_object('status', v_registration.status),
		jsonb_build_object('status', _action, 'jersey_number', _jersey_number),
		v_actor
	);
end;
$$;
revoke all on function public.approve_player_registration(uuid, text, integer) from public, anon;
grant execute on function public.approve_player_registration(uuid, text, integer) to authenticated;

alter table public.audit_logs drop constraint if exists audit_logs_action_check;
alter table public.audit_logs add constraint audit_logs_action_check check (
	action in (
		'INSERT','UPDATE','DELETE','STATUS_CHANGE','NAME_CORRECTION_REQUESTED',
		'NAME_CORRECTION_APPROVED','NAME_CORRECTION_REJECTED','NAME_CORRECTION_CANCELLED',
		'PHONE_VERIFIED','PLAYER_REGISTERED','PLAYER_REGISTRATION_APPROVED','PLAYER_REGISTRATION_REJECTED'
	)
);
