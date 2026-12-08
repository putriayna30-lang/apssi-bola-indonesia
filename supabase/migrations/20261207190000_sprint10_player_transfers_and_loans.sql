alter table public.player_registrations
	add column if not exists registration_type text not null default 'permanent'
		check (registration_type in ('permanent', 'loan')),
	add column if not exists transfer_id uuid,
	add column if not exists loan_end_date date;

create table if not exists public.player_transfers (
	id uuid primary key default gen_random_uuid(),
	player_id uuid not null references public.players(id) on delete restrict,
	movement_type text not null check (movement_type in ('permanent', 'loan')),
	from_team_id uuid not null references public.teams(id) on delete restrict,
	from_organization_id uuid not null references public.organizations(id) on delete restrict,
	to_team_id uuid not null references public.teams(id) on delete restrict,
	to_organization_id uuid not null references public.organizations(id) on delete restrict,
	target_jersey_number integer check (target_jersey_number between 1 and 99),
	target_position text not null default 'MF' check (target_position in ('GK', 'DF', 'MF', 'FW')),
	status text not null default 'pending_origin'
		check (status in ('pending_origin', 'approved', 'rejected', 'cancelled', 'completed')),
	tournament_name text,
	loan_start_date date,
	loan_end_date date,
	guardian_consent_id uuid references public.consents(id) on delete restrict,
	applicant_notes text,
	origin_notes text,
	created_by uuid not null references auth.users(id) on delete restrict,
	resolved_by uuid references auth.users(id) on delete set null,
	created_at timestamptz not null default now(),
	resolved_at timestamptz,
	constraint player_transfers_loan_dates_check check (
		movement_type <> 'loan'
		or (loan_start_date is not null and loan_end_date is not null and loan_end_date > loan_start_date)
	)
);

create index if not exists idx_player_transfers_origin on public.player_transfers(from_organization_id, status);
create index if not exists idx_player_transfers_target on public.player_transfers(to_organization_id, status);
create index if not exists idx_player_transfers_player on public.player_transfers(player_id);

do $$
begin
	if not exists (
		select 1 from pg_constraint
		where conname = 'fk_player_registrations_transfer'
			and conrelid = 'public.player_registrations'::regclass
	) then
		alter table public.player_registrations
			add constraint fk_player_registrations_transfer
			foreign key (transfer_id) references public.player_transfers(id) on delete set null;
	end if;
end;
$$;

revoke all on public.player_transfers from public, anon, authenticated;
grant select on public.player_transfers to authenticated;
alter table public.player_transfers enable row level security;
create policy "club managers read their transfer requests" on public.player_transfers
for select to authenticated
using (
	exists (
		select 1
		from public.organization_memberships om
		join public.user_roles ur on ur.user_id = om.user_id
		where om.user_id = (select auth.uid())
			and om.status = 'active'
			and om.organization_id in (player_transfers.from_organization_id, player_transfers.to_organization_id)
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	)
);

drop function if exists public.get_club_registration_queue(uuid);
create function public.get_club_registration_queue(_organization_id uuid)
returns table (
	registration_id uuid,
	team_id uuid,
	team_name text,
	age_category_code text,
	player_full_name text,
	player_age integer,
	is_minor boolean,
	"position" text,
	requested_jersey integer,
	status text,
	notes text,
	registration_type text,
	loan_end_date date,
	registered_at timestamptz,
	guardian_verified boolean,
	football_id_code text
)
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_minor record;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if not exists (
		select 1
		from public.organization_memberships om
		join public.user_roles ur on ur.user_id = om.user_id
		where om.organization_id = _organization_id
			and om.user_id = v_actor
			and om.status = 'active'
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	) then
		raise exception 'Tidak berwenang mengakses antrean organisasi ini.' using errcode = '42501';
	end if;

	for v_minor in
		select distinct p.user_id
		from public.player_registrations pr
		join public.teams t on t.id = pr.team_id
		join public.players p on p.id = pr.player_id
		join lateral (
			select iv.birth_date from public.identity_verifications iv
			where iv.user_id = p.user_id and iv.status = 'verified'
			order by iv.verified_at desc nulls last limit 1
		) verified_identity on true
		where t.organization_id = _organization_id
			and extract(year from age(current_date, verified_identity.birth_date)) < 18
	loop
		perform public.log_sensitive_data_access(
			v_minor.user_id, 'club_registration_review', null,
			'Tinjauan registrasi pemain anak oleh pengurus klub',
			jsonb_build_object('organization_id', _organization_id)
		);
	end loop;

	return query
	select pr.id, t.id, t.name, ac.code, prof.full_name,
		extract(year from age(current_date, identity_row.birth_date))::integer,
		extract(year from age(current_date, identity_row.birth_date)) < 18,
		pr.position, pr.jersey_number, pr.status, pr.notes, pr.registration_type,
		pr.loan_end_date, pr.registered_at,
		exists (
			select 1 from public.player_guardians pg
			where pg.player_id = p.user_id and pg.verification_status = 'verified'
		), fi.code
	from public.player_registrations pr
	join public.teams t on t.id = pr.team_id
	join public.age_categories ac on ac.id = t.age_category_id
	join public.players p on p.id = pr.player_id
	join public.profiles prof on prof.id = p.user_id
	join public.football_ids fi on fi.id = p.football_id
	join lateral (
		select iv.birth_date from public.identity_verifications iv
		where iv.user_id = p.user_id and iv.status = 'verified'
		order by iv.verified_at desc nulls last limit 1
	) identity_row on true
	where t.organization_id = _organization_id
	order by pr.registered_at desc;
end;
$$;
revoke all on function public.get_club_registration_queue(uuid) from public, anon;
grant execute on function public.get_club_registration_queue(uuid) to authenticated;

create or replace function public.lookup_player_for_transfer(
	_to_team_id uuid,
	_football_id_code text
)
returns table (
	player_id uuid,
	player_full_name text,
	player_age integer,
	is_minor boolean,
	football_id_code text,
	from_team_id uuid,
	from_team_name text,
	from_organization_id uuid,
	guardian_consent_id uuid,
	guardian_name text,
	guardian_relationship text,
	consent_granted_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_target_org_id uuid;
	v_player_id uuid;
	v_player_user_id uuid;
	v_player_name text;
	v_code text;
	v_birth_date date;
	v_age integer;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	select t.organization_id into v_target_org_id
	from public.teams t
	where t.id = _to_team_id and t.is_active;
	if not found then
		raise exception 'Tim tujuan tidak ditemukan atau tidak aktif.' using errcode = '22023';
	end if;
	if not exists (
		select 1
		from public.organization_memberships om
		join public.user_roles ur on ur.user_id = om.user_id
		where om.organization_id = v_target_org_id
			and om.user_id = v_actor
			and om.status = 'active'
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	) then
		raise exception 'Tidak berwenang mencari pemain untuk tim tujuan ini.' using errcode = '42501';
	end if;

	select p.id, p.user_id, prof.full_name, fi.code
	into v_player_id, v_player_user_id, v_player_name, v_code
	from public.football_ids fi
	join public.players p on p.football_id = fi.id and p.status = 'active'
	join public.profiles prof on prof.id = p.user_id
	where fi.code = upper(btrim(_football_id_code)) and fi.status = 'active';
	if not found then
		raise exception 'Football ID aktif tidak ditemukan.' using errcode = '22023';
	end if;

	select iv.birth_date into v_birth_date
	from public.identity_verifications iv
	where iv.user_id = v_player_user_id and iv.status = 'verified'
	order by iv.verified_at desc nulls last limit 1;
	if v_birth_date is null then
		raise exception 'Tanggal lahir terverifikasi pemain tidak tersedia.' using errcode = '22023';
	end if;
	v_age := extract(year from age(current_date, v_birth_date))::integer;
	if not exists (
		select 1 from public.player_registrations pr
		where pr.player_id = v_player_id
			and pr.status = 'approved'
			and pr.registration_type = 'permanent'
	) then
		raise exception 'Pemain tidak memiliki registrasi permanen aktif sebagai klub asal.' using errcode = '22023';
	end if;

	if v_age < 18 then
		perform public.log_sensitive_data_access(
			v_player_user_id, 'club_registration_review', null,
			'Pencarian pemain anak untuk permohonan transfer/peminjaman',
			jsonb_build_object('to_organization_id', v_target_org_id)
		);
	end if;

	return query
	select v_player_id, v_player_name, v_age, v_age < 18, v_code,
		pr.team_id, t.name, t.organization_id,
		c.id, c.consent_metadata ->> 'guardian_name', c.relationship, c.granted_at
	from public.player_registrations pr
	join public.teams t on t.id = pr.team_id
	left join public.consents c on c.user_id = v_player_user_id
		and c.given_by = v_player_user_id
		and c.consent_type = 'child_safeguarding_guardian_consent'
		and c.status = 'granted'
		and c.revoked_at is null
		and exists (
			select 1 from public.player_guardians pg
			where pg.player_id = v_player_user_id
				and pg.verification_status = 'verified'
				and lower(btrim(pg.full_name)) = lower(btrim(coalesce(c.consent_metadata ->> 'guardian_name', '')))
		)
	where pr.player_id = v_player_id
		and pr.status = 'approved'
		and pr.registration_type = 'permanent'
	order by pr.registered_at desc, c.granted_at desc nulls last;
end;
$$;
revoke all on function public.lookup_player_for_transfer(uuid, text) from public, anon;
grant execute on function public.lookup_player_for_transfer(uuid, text) to authenticated;

create or replace function public.request_player_transfer(
	_player_id uuid,
	_from_team_id uuid,
	_to_team_id uuid,
	_movement_type text,
	_target_jersey_number integer default null,
	_target_position text default 'MF',
	_tournament_name text default null,
	_loan_start_date date default null,
	_loan_end_date date default null,
	_guardian_consent_id uuid default null,
	_applicant_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_player public.players%rowtype;
	v_from_team public.teams%rowtype;
	v_to_team public.teams%rowtype;
	v_category public.age_categories%rowtype;
	v_origin_registration public.player_registrations%rowtype;
	v_birth_date date;
	v_age integer;
	v_transfer_id uuid;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _movement_type is null or _movement_type not in ('permanent', 'loan') then
		raise exception 'Tipe perpindahan tidak valid.' using errcode = '22023';
	end if;
	if _from_team_id is null or _to_team_id is null or _from_team_id = _to_team_id then
		raise exception 'Tim asal dan tujuan harus berbeda dan valid.' using errcode = '22023';
	end if;
	if _target_jersey_number is not null and (_target_jersey_number < 1 or _target_jersey_number > 99) then
		raise exception 'Nomor punggung harus antara 1 sampai 99.' using errcode = '22023';
	end if;
	if coalesce(_target_position, 'MF') not in ('GK', 'DF', 'MF', 'FW') then
		raise exception 'Posisi pemain tidak valid.' using errcode = '22023';
	end if;
	if _movement_type = 'loan' and (
		_loan_start_date is null or _loan_end_date is null or _loan_end_date <= _loan_start_date
	) then
		raise exception 'Tanggal selesai peminjaman harus lebih akhir dari tanggal mulai.' using errcode = '22023';
	end if;

	select * into v_from_team from public.teams where id = _from_team_id and is_active;
	if not found then
		raise exception 'Tim asal tidak ditemukan atau tidak aktif.' using errcode = '22023';
	end if;
	select * into v_to_team from public.teams where id = _to_team_id and is_active;
	if not found then
		raise exception 'Tim tujuan tidak ditemukan atau tidak aktif.' using errcode = '22023';
	end if;
	if not exists (
		select 1
		from public.organization_memberships om
		join public.user_roles ur on ur.user_id = om.user_id
		where om.organization_id = v_to_team.organization_id
			and om.user_id = v_actor
			and om.status = 'active'
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	) then
		raise exception 'Tidak berwenang mengajukan perpindahan untuk klub tujuan ini.' using errcode = '42501';
	end if;

	select * into v_player from public.players where id = _player_id and status = 'active';
	if not found then
		raise exception 'Pemain aktif tidak ditemukan.' using errcode = '22023';
	end if;
	select * into v_origin_registration
	from public.player_registrations pr
	where pr.player_id = _player_id
		and pr.team_id = _from_team_id
		and pr.status = 'approved'
		and pr.registration_type = 'permanent'
	for update;
	if not found then
		raise exception 'Tim asal bukan pemegang registrasi permanen aktif pemain.' using errcode = '22023';
	end if;
	if exists (
		select 1 from public.player_registrations pr
		where pr.player_id = _player_id
			and pr.team_id = _to_team_id
			and pr.status in ('pending', 'approved')
	) then
		raise exception 'Pemain sudah memiliki registrasi aktif atau menunggu pada tim tujuan.' using errcode = '23505';
	end if;
	if exists (
		select 1 from public.player_transfers pt
		where pt.player_id = _player_id and pt.status = 'pending_origin'
	) then
		raise exception 'Pemain sudah memiliki permohonan transfer/peminjaman yang menunggu.' using errcode = '23505';
	end if;
	if _target_jersey_number is not null and exists (
		select 1 from public.player_registrations pr
		where pr.team_id = _to_team_id
			and pr.jersey_number = _target_jersey_number
			and pr.status = 'approved'
	) then
		raise exception 'Nomor punggung % sudah digunakan di tim tujuan.', _target_jersey_number using errcode = '23505';
	end if;

	select * into v_category
	from public.age_categories ac
	where ac.id = v_to_team.age_category_id and ac.is_active;
	if not found then
		raise exception 'Kategori umur tim tujuan tidak tersedia.' using errcode = '22023';
	end if;
	select iv.birth_date into v_birth_date
	from public.identity_verifications iv
	where iv.user_id = v_player.user_id and iv.status = 'verified'
	order by iv.verified_at desc nulls last limit 1;
	if v_birth_date is null then
		raise exception 'Tanggal lahir terverifikasi pemain tidak tersedia.' using errcode = '22023';
	end if;
	v_age := extract(year from age(current_date, v_birth_date))::integer;
	if v_category.min_age is not null and v_age < v_category.min_age then
		raise exception 'Usia pemain di bawah batas minimum kategori tim tujuan.' using errcode = '22023';
	end if;
	if v_category.max_age is not null and v_age > v_category.max_age then
		raise exception 'Usia pemain melebihi batas maksimum kategori tim tujuan.' using errcode = '22023';
	end if;

	if v_age < 18 then
		if not exists (
			select 1 from public.player_guardians pg
			where pg.player_id = v_player.user_id and pg.verification_status = 'verified'
		) then
			raise exception 'Atlet anak wajib memiliki wali terverifikasi.' using errcode = '42501';
		end if;
		if _guardian_consent_id is null or not exists (
			select 1
			from public.consents c
			where c.id = _guardian_consent_id
				and c.user_id = v_player.user_id
				and c.given_by = v_player.user_id
				and c.consent_type = 'child_safeguarding_guardian_consent'
				and c.status = 'granted'
				and c.revoked_at is null
				and exists (
					select 1 from public.player_guardians pg
					where pg.player_id = v_player.user_id
						and pg.verification_status = 'verified'
						and lower(btrim(pg.full_name)) = lower(btrim(coalesce(c.consent_metadata ->> 'guardian_name', '')))
				)
		) then
			raise exception 'Persetujuan digital wali sah yang terverifikasi wajib disertakan.' using errcode = '42501';
		end if;
		perform public.log_sensitive_data_access(
			v_player.user_id, 'club_registration_review', null,
			'Permohonan transfer/peminjaman atlet anak oleh klub tujuan',
			jsonb_build_object('from_team_id', _from_team_id, 'to_team_id', _to_team_id)
		);
	end if;

	insert into public.player_transfers (
		player_id, movement_type, from_team_id, from_organization_id,
		to_team_id, to_organization_id, target_jersey_number, target_position,
		tournament_name, loan_start_date, loan_end_date, guardian_consent_id,
		applicant_notes, created_by, status
	) values (
		_player_id, _movement_type, _from_team_id, v_from_team.organization_id,
		_to_team_id, v_to_team.organization_id, _target_jersey_number, coalesce(_target_position, 'MF'),
		_tournament_name, _loan_start_date, _loan_end_date,
		case when v_age < 18 then _guardian_consent_id else null end,
		nullif(btrim(coalesce(_applicant_notes, '')), ''), v_actor, 'pending_origin'
	) returning id into v_transfer_id;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'player_transfers', v_transfer_id, 'INSERT', null,
		jsonb_build_object(
			'event', 'PLAYER_TRANSFER_REQUESTED', 'player_id', _player_id,
			'movement_type', _movement_type, 'from_team_id', _from_team_id,
			'to_team_id', _to_team_id, 'status', 'pending_origin'
		), v_actor
	);
	return v_transfer_id;
end;
$$;
revoke all on function public.request_player_transfer(uuid, uuid, uuid, text, integer, text, text, date, date, uuid, text) from public, anon;
grant execute on function public.request_player_transfer(uuid, uuid, uuid, text, integer, text, text, date, date, uuid, text) to authenticated;

create or replace function public.approve_player_transfer_origin(
	_transfer_id uuid,
	_action text,
	_origin_notes text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_transfer public.player_transfers%rowtype;
	v_origin_registration public.player_registrations%rowtype;
	v_target_team public.teams%rowtype;
	v_target_category public.age_categories%rowtype;
	v_player public.players%rowtype;
	v_birth_date date;
	v_age integer;
	v_new_registration_id uuid;
	v_notes text := nullif(btrim(coalesce(_origin_notes, '')), '');
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _action is null or _action not in ('approved', 'rejected') then
		raise exception 'Aksi tidak valid. Harus approved atau rejected.' using errcode = '22023';
	end if;
	if _action = 'rejected' and char_length(coalesce(v_notes, '')) < 10 then
		raise exception 'Alasan penolakan wajib diisi minimal 10 karakter.' using errcode = '22023';
	end if;
	select * into v_transfer
	from public.player_transfers pt
	where pt.id = _transfer_id
	for update;
	if not found then
		raise exception 'Data permohonan transfer tidak ditemukan.' using errcode = '22023';
	end if;
	if v_transfer.status <> 'pending_origin' then
		raise exception 'Permohonan ini sudah diselesaikan sebelumnya.' using errcode = '22023';
	end if;
	if not exists (
		select 1
		from public.organization_memberships om
		join public.user_roles ur on ur.user_id = om.user_id
		where om.organization_id = v_transfer.from_organization_id
			and om.user_id = v_actor
			and om.status = 'active'
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	) then
		raise exception 'Tidak berwenang memproses permohonan klub asal ini.' using errcode = '42501';
	end if;

	if _action = 'rejected' then
		update public.player_transfers
		set status = 'rejected', origin_notes = v_notes, resolved_by = v_actor, resolved_at = now()
		where id = _transfer_id;
		insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
		values (
			'player_transfers', _transfer_id, 'STATUS_CHANGE',
			jsonb_build_object('status', 'pending_origin'),
			jsonb_build_object('event', 'PLAYER_TRANSFER_REJECTED', 'status', 'rejected', 'origin_notes', v_notes),
			v_actor
		);
		return true;
	end if;

	select * into v_player from public.players where id = v_transfer.player_id and status = 'active';
	if not found then
		raise exception 'Profil pemain tidak aktif.' using errcode = '22023';
	end if;
	select * into v_origin_registration
	from public.player_registrations pr
	where pr.player_id = v_transfer.player_id
		and pr.team_id = v_transfer.from_team_id
		and pr.status = 'approved'
		and pr.registration_type = 'permanent'
	for update;
	if not found then
		raise exception 'Registrasi permanen aktif klub asal tidak ditemukan.' using errcode = '22023';
	end if;
	select * into v_target_team
	from public.teams t
	where t.id = v_transfer.to_team_id and t.organization_id = v_transfer.to_organization_id and t.is_active;
	if not found then
		raise exception 'Tim tujuan tidak tersedia atau tidak aktif.' using errcode = '22023';
	end if;
	select * into v_target_category
	from public.age_categories ac
	where ac.id = v_target_team.age_category_id and ac.is_active;
	if not found then
		raise exception 'Kategori umur tim tujuan tidak tersedia.' using errcode = '22023';
	end if;
	select iv.birth_date into v_birth_date
	from public.identity_verifications iv
	where iv.user_id = v_player.user_id and iv.status = 'verified'
	order by iv.verified_at desc nulls last limit 1;
	if v_birth_date is null then
		raise exception 'Tanggal lahir terverifikasi pemain tidak tersedia.' using errcode = '22023';
	end if;
	v_age := extract(year from age(current_date, v_birth_date))::integer;
	if v_target_category.min_age is not null and v_age < v_target_category.min_age then
		raise exception 'Usia pemain di bawah batas minimum kategori tim tujuan.' using errcode = '22023';
	end if;
	if v_target_category.max_age is not null and v_age > v_target_category.max_age then
		raise exception 'Usia pemain melebihi batas maksimum kategori tim tujuan.' using errcode = '22023';
	end if;
	if v_age < 18 and not exists (
		select 1
		from public.consents c
		where c.id = v_transfer.guardian_consent_id
			and c.user_id = v_player.user_id
			and c.given_by = v_player.user_id
			and c.consent_type = 'child_safeguarding_guardian_consent'
			and c.status = 'granted'
			and c.revoked_at is null
			and exists (
				select 1 from public.player_guardians pg
				where pg.player_id = v_player.user_id
					and pg.verification_status = 'verified'
				and lower(btrim(pg.full_name)) = lower(btrim(coalesce(c.consent_metadata ->> 'guardian_name', '')))
			)
	) then
		raise exception 'Persetujuan wali atlet anak sudah tidak berlaku atau tidak terverifikasi.' using errcode = '42501';
	end if;

	if v_transfer.movement_type = 'permanent' then
		update public.player_registrations
		set status = 'transferred', jersey_number = null,
			notes = concat_ws(' | ', nullif(btrim(notes), ''), 'Ditransfer permanen (Ref: ' || _transfer_id::text || ')'),
			updated_at = now()
		where id = v_origin_registration.id;
		insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
		values (
			'player_registrations', v_origin_registration.id, 'STATUS_CHANGE',
			jsonb_build_object('status', v_origin_registration.status, 'jersey_number', v_origin_registration.jersey_number),
			jsonb_build_object('status', 'transferred', 'jersey_number', null, 'transfer_id', _transfer_id),
			v_actor
		);
	end if;

	begin
		insert into public.player_registrations (
			team_id, player_id, position, jersey_number, status, approved_by, approved_at,
			registration_type, transfer_id, loan_end_date, guardian_consent_id, notes
		) values (
			v_transfer.to_team_id, v_transfer.player_id, v_transfer.target_position,
			v_transfer.target_jersey_number, 'approved', v_actor, now(),
			v_transfer.movement_type, v_transfer.id,
			case when v_transfer.movement_type = 'loan' then v_transfer.loan_end_date else null end,
			case when v_age < 18 then v_transfer.guardian_consent_id else null end,
			case when v_transfer.movement_type = 'loan'
				then concat_ws(' ', 'Peminjaman turnamen:', coalesce(nullif(btrim(v_transfer.tournament_name), ''), '-'), 'sampai', v_transfer.loan_end_date::text, nullif(btrim(v_transfer.applicant_notes), ''))
				else concat_ws(' ', 'Transfer permanen disetujui klub asal.', nullif(btrim(v_transfer.applicant_notes), ''))
			end
		) returning id into v_new_registration_id;
	exception when unique_violation then
		raise exception 'Registrasi atau nomor punggung pemain sudah aktif di tim tujuan.' using errcode = '23505';
	end;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'player_registrations', v_new_registration_id, 'INSERT', null,
		jsonb_build_object(
			'team_id', v_transfer.to_team_id, 'player_id', v_transfer.player_id,
			'status', 'approved', 'registration_type', v_transfer.movement_type,
			'transfer_id', _transfer_id, 'loan_end_date', case when v_transfer.movement_type = 'loan' then v_transfer.loan_end_date else null end
		), v_actor
	);
	update public.player_transfers
	set status = 'approved', origin_notes = v_notes, resolved_by = v_actor, resolved_at = now()
	where id = _transfer_id;
	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'player_transfers', _transfer_id, 'STATUS_CHANGE',
		jsonb_build_object('status', 'pending_origin'),
		jsonb_build_object(
			'event', case when v_transfer.movement_type = 'permanent' then 'PLAYER_TRANSFER_APPROVED' else 'PLAYER_LOAN_APPROVED' end,
			'status', 'approved', 'movement_type', v_transfer.movement_type,
			'from_team_id', v_transfer.from_team_id, 'to_team_id', v_transfer.to_team_id,
			'origin_notes', v_notes
		), v_actor
	);
	return true;
end;
$$;
revoke all on function public.approve_player_transfer_origin(uuid, text, text) from public, anon;
grant execute on function public.approve_player_transfer_origin(uuid, text, text) to authenticated;

create or replace function public.get_club_transfers_queue(
	_organization_id uuid,
	_scope text
)
returns table (
	transfer_id uuid,
	player_id uuid,
	player_full_name text,
	player_age integer,
	is_minor boolean,
	football_id_code text,
	movement_type text,
	from_team_id uuid,
	from_team_name text,
	from_org_name text,
	to_team_id uuid,
	to_team_name text,
	to_org_name text,
	target_jersey_number integer,
	target_position text,
	tournament_name text,
	loan_start_date date,
	loan_end_date date,
	status text,
	applicant_notes text,
	origin_notes text,
	created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_minor record;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _scope is null or _scope not in ('incoming', 'outgoing') then
		raise exception 'Scope antrean transfer tidak valid.' using errcode = '22023';
	end if;
	if not exists (
		select 1
		from public.organization_memberships om
		join public.user_roles ur on ur.user_id = om.user_id
		where om.organization_id = _organization_id
			and om.user_id = v_actor
			and om.status = 'active'
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	) then
		raise exception 'Tidak berwenang melihat antrean transfer organisasi ini.' using errcode = '42501';
	end if;

	for v_minor in
		select distinct p.user_id
		from public.player_transfers pt
		join public.players p on p.id = pt.player_id
		join lateral (
			select iv.birth_date from public.identity_verifications iv
			where iv.user_id = p.user_id and iv.status = 'verified'
			order by iv.verified_at desc nulls last limit 1
		) identity_row on true
		where (
			(_scope = 'incoming' and pt.from_organization_id = _organization_id)
			or (_scope = 'outgoing' and pt.to_organization_id = _organization_id)
		)
			and extract(year from age(current_date, identity_row.birth_date)) < 18
	loop
		perform public.log_sensitive_data_access(
			v_minor.user_id, 'club_registration_review', null,
			'Tinjauan permohonan transfer/peminjaman pemain anak oleh pengurus klub',
			jsonb_build_object('organization_id', _organization_id, 'scope', _scope)
		);
	end loop;

	return query
	select pt.id, pt.player_id, prof.full_name,
		extract(year from age(current_date, identity_row.birth_date))::integer,
		extract(year from age(current_date, identity_row.birth_date)) < 18,
		fi.code, pt.movement_type, pt.from_team_id, ft.name, fo.name,
		pt.to_team_id, tt.name, too.name, pt.target_jersey_number, pt.target_position,
		pt.tournament_name, pt.loan_start_date, pt.loan_end_date, pt.status,
		pt.applicant_notes, pt.origin_notes, pt.created_at
	from public.player_transfers pt
	join public.players p on p.id = pt.player_id
	join public.profiles prof on prof.id = p.user_id
	join public.football_ids fi on fi.id = p.football_id
	join public.teams ft on ft.id = pt.from_team_id
	join public.organizations fo on fo.id = pt.from_organization_id
	join public.teams tt on tt.id = pt.to_team_id
	join public.organizations too on too.id = pt.to_organization_id
	join lateral (
		select iv.birth_date from public.identity_verifications iv
		where iv.user_id = p.user_id and iv.status = 'verified'
		order by iv.verified_at desc nulls last limit 1
	) identity_row on true
	where (
		(_scope = 'incoming' and pt.from_organization_id = _organization_id)
		or (_scope = 'outgoing' and pt.to_organization_id = _organization_id)
	)
	order by pt.created_at desc;
end;
$$;
revoke all on function public.get_club_transfers_queue(uuid, text) from public, anon;
grant execute on function public.get_club_transfers_queue(uuid, text) to authenticated;