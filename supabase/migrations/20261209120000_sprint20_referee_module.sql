-- Migration: Sprint 20 - Referee and Match Official Module
-- PSSI referee registration, license verification, match officiating assignments.

do $$
begin
	if not exists (select 1 from pg_type where typname = 'referee_license_level') then
		create type public.referee_license_level as enum ('c3_regional', 'c2_provincial', 'c1_national', 'fifa');
	end if;
	if not exists (select 1 from pg_type where typname = 'referee_status') then
		create type public.referee_status as enum ('draft', 'pending', 'verified', 'suspended', 'rejected');
	end if;
end;
$$;

create table if not exists public.referees (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null unique references public.profiles(id) on delete cascade,
	regency_id uuid references public.regencies(id) on delete set null,
	status public.referee_status not null default 'pending',
	registration_number text unique,
	highest_license_level public.referee_license_level,
	total_matches_officiated integer not null default 0 check (total_matches_officiated >= 0),
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create table if not exists public.referee_licenses (
	id uuid primary key default gen_random_uuid(),
	referee_id uuid not null references public.referees(id) on delete cascade,
	license_level public.referee_license_level not null,
	certificate_number text not null,
	issued_date date not null,
	expiry_date date,
	certificate_file_path text not null,
	certificate_hash text not null,
	verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
	reviewed_by uuid references public.profiles(id) on delete set null,
	reviewed_at timestamptz,
	rejection_reason text,
	created_at timestamptz not null default now(),
	constraint uq_referee_certificate_hash unique (certificate_hash)
);

create index if not exists idx_referees_status on public.referees(status);
create index if not exists idx_referees_regency on public.referees(regency_id);
create index if not exists idx_referee_licenses_referee on public.referee_licenses(referee_id);
create index if not exists idx_referee_licenses_status on public.referee_licenses(verification_status);

alter table public.matches
	add column if not exists assistant_referee_1_user_id uuid references public.profiles(id) on delete set null,
	add column if not exists assistant_referee_2_user_id uuid references public.profiles(id) on delete set null,
	add column if not exists fourth_official_user_id uuid references public.profiles(id) on delete set null,
	add column if not exists match_commissioner_user_id uuid references public.profiles(id) on delete set null;

create sequence if not exists public.referee_registration_seq;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('referee-certificates', 'referee-certificates', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update set
	public = false,
	file_size_limit = 5242880,
	allowed_mime_types = array['image/jpeg', 'image/png', 'application/pdf'];

alter table public.referees enable row level security;
alter table public.referee_licenses enable row level security;

revoke all on public.referees from anon, public;
grant select on public.referees to anon, authenticated;
revoke all on public.referee_licenses from anon, public;
grant select on public.referee_licenses to anon, authenticated;

do $$
begin
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='referees' and policyname='referees own read') then
		create policy "referees own read" on public.referees for select to authenticated using (user_id = (select auth.uid()));
	end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='referees' and policyname='public read verified referees') then
		create policy "public read verified referees" on public.referees for select to anon, authenticated using (status = 'verified');
	end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='referees' and policyname='pssi admins read all referees') then
		create policy "pssi admins read all referees" on public.referees for select to authenticated using (
			public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
			or public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role)
			or public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role)
		);
	end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='referee_licenses' and policyname='referee licenses own read') then
		create policy "referee licenses own read" on public.referee_licenses for select to authenticated using (exists (
			select 1 from public.referees r where r.id = referee_licenses.referee_id and r.user_id = (select auth.uid())
		));
	end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='referee_licenses' and policyname='pssi admins read all referee licenses') then
		create policy "pssi admins read all referee licenses" on public.referee_licenses for select to authenticated using (
			public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
			or public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role)
			or public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role)
		);
	end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='referee_licenses' and policyname='verified referee licenses public directory read') then
		create policy "verified referee licenses public directory read" on public.referee_licenses for select to anon, authenticated using (verification_status = 'verified');
	end if;
	if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='referee upload certificate files') then
		create policy "referee upload certificate files" on storage.objects for insert to authenticated with check (
			bucket_id = 'referee-certificates' and (storage.foldername(name))[1] = (select auth.uid())::text
		);
	end if;
	if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='referee certificate pssi review read') then
		create policy "referee certificate pssi review read" on storage.objects for select to authenticated using (
			bucket_id = 'referee-certificates' and (
				(storage.foldername(name))[1] = (select auth.uid())::text
				or public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
				or public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role)
				or public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role)
			)
		);
	end if;
end;
$$;

create or replace function public.register_referee_profile(_regency_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	v_user_id uuid := auth.uid();
	v_referee_id uuid;
	v_regency_id uuid := _regency_id;
begin
	if v_user_id is null then
		raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501';
	end if;
	if v_regency_id is not null and not exists (select 1 from public.regencies r where r.id = v_regency_id and r.is_active) then
		raise exception 'Wilayah kabupaten/kota tidak valid.' using errcode = '22023';
	end if;

	insert into public.referees (user_id, regency_id, status)
	values (v_user_id, v_regency_id, 'pending')
	on conflict (user_id) do update set
		regency_id = coalesce(excluded.regency_id, public.referees.regency_id),
		status = case when public.referees.status = 'verified' then public.referees.status else 'pending' end,
		updated_at = now()
	returning id into v_referee_id;

	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	values ('referees', v_referee_id, 'INSERT', jsonb_build_object('reason', 'Registrasi mandiri profil wasit PSSI'), v_user_id);
	return v_referee_id;
end;
$$;
revoke all on function public.register_referee_profile(uuid) from public, anon;
grant execute on function public.register_referee_profile(uuid) to authenticated;

create or replace function public.submit_referee_license(
	_license_level public.referee_license_level,
	_cert_number text,
	_issued_date date,
	_expiry_date date,
	_file_path text,
	_file_hash text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	v_user_id uuid := auth.uid();
	v_referee_id uuid;
	v_license_id uuid;
begin
	if v_user_id is null then
		raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501';
	end if;
	if trim(coalesce(_cert_number, '')) = '' then
		raise exception 'Nomor sertifikat wajib diisi.' using errcode = '22023';
	end if;
	if _issued_date is null or _issued_date > current_date then
		raise exception 'Tanggal terbit tidak boleh kosong atau berada di masa depan.' using errcode = '22023';
	end if;
	if _expiry_date is not null and _expiry_date < _issued_date then
		raise exception 'Tanggal kedaluwarsa harus sesudah tanggal terbit.' using errcode = '22023';
	end if;
	if exists (select 1 from public.referee_licenses where certificate_hash = trim(_file_hash)) then
		raise exception 'Duplikasi sertifikat terdeteksi: hash berkas sudah terdaftar.' using errcode = '23505';
	end if;

	select id into v_referee_id from public.referees where user_id = v_user_id;
	if v_referee_id is null then
		raise exception 'Daftarkan profil wasit terlebih dahulu.' using errcode = '42501';
	end if;

	insert into public.referee_licenses (
		referee_id, license_level, certificate_number, issued_date, expiry_date,
		certificate_file_path, certificate_hash, verification_status
	)
	values (
		v_referee_id, _license_level, trim(_cert_number), _issued_date, _expiry_date,
		trim(_file_path), trim(_file_hash), 'pending'
	)
	returning id into v_license_id;

	update public.referees set status = 'pending', updated_at = now() where id = v_referee_id;
	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	values ('referee_licenses', v_license_id, 'INSERT', jsonb_build_object('license_level', _license_level::text, 'certificate_number', trim(_cert_number)), v_user_id);
	return v_license_id;
end;
$$;
revoke all on function public.submit_referee_license(public.referee_license_level, text, date, date, text, text) from public, anon;
grant execute on function public.submit_referee_license(public.referee_license_level, text, date, date, text, text) to authenticated;

create or replace function public.get_referee_verification_queue(_status text default 'pending')
returns table (
	license_id uuid,
	referee_id uuid,
	referee_user_id uuid,
	full_name text,
	email text,
	regency text,
	license_level public.referee_license_level,
	certificate_number text,
	certificate_file_path text,
	issued_date date,
	expiry_date date,
	license_status text,
	rejection_reason text,
	submitted_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
	v_caller_id uuid := auth.uid();
begin
	if v_caller_id is null then
		raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501';
	end if;
	if not (
		public.has_role(v_caller_id, 'platform_super_admin'::public.app_role)
		or public.has_role(v_caller_id, 'pssi_provincial_admin'::public.app_role)
		or public.has_role(v_caller_id, 'pssi_regional_admin'::public.app_role)
	) then
		raise exception 'Akses ditolak: hanya Admin PSSI dan Super Admin.' using errcode = '42501';
	end if;

	return query
	select
		cl.id,
		r.id,
		r.user_id,
		p.full_name,
		u.email,
		rg.name,
		cl.license_level,
		cl.certificate_number,
		cl.certificate_file_path,
		cl.issued_date,
		cl.expiry_date,
		cl.verification_status,
		cl.rejection_reason,
		cl.created_at
	from public.referee_licenses cl
	join public.referees r on r.id = cl.referee_id
	join public.profiles p on p.id = r.user_id
	join auth.users u on u.id = r.user_id
	left join public.regencies rg on rg.id = r.regency_id
	where (_status is null or cl.verification_status = _status)
	order by cl.created_at desc;
end;
$$;
revoke all on function public.get_referee_verification_queue(text) from public, anon;
grant execute on function public.get_referee_verification_queue(text) to authenticated;

create or replace function public.review_referee_license(_license_id uuid, _action text, _rejection_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
	v_caller_id uuid := auth.uid();
	v_license record;
	v_referee record;
	v_highest public.referee_license_level;
	v_registration_number text;
begin
	if v_caller_id is null then
		raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501';
	end if;
	if not (
		public.has_role(v_caller_id, 'platform_super_admin'::public.app_role)
		or public.has_role(v_caller_id, 'pssi_provincial_admin'::public.app_role)
		or public.has_role(v_caller_id, 'pssi_regional_admin'::public.app_role)
	) then
		raise exception 'Akses ditolak: hanya Admin PSSI dan Super Admin.' using errcode = '42501';
	end if;
	if _action not in ('verified', 'rejected') then
		raise exception 'Aksi tidak valid: verified atau rejected.' using errcode = '22023';
	end if;

	select * into v_license from public.referee_licenses where id = _license_id for update;
	if not found then raise exception 'Lisensi wasit tidak ditemukan.' using errcode = 'P0002'; end if;
	select * into v_referee from public.referees where id = v_license.referee_id for update;
	if not found then raise exception 'Profil wasit tidak ditemukan.' using errcode = 'P0002'; end if;

	if _action = 'rejected' then
		if _rejection_reason is null or length(trim(_rejection_reason)) < 5 then
			raise exception 'Alasan penolakan minimal 5 karakter.' using errcode = '22023';
		end if;
		update public.referee_licenses set verification_status = 'rejected', rejection_reason = trim(_rejection_reason), reviewed_by = v_caller_id, reviewed_at = now() where id = _license_id;
		update public.referees set status = 'rejected', updated_at = now() where id = v_referee.id;
		insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
		values ('referee_licenses', _license_id, 'STATUS_CHANGE', jsonb_build_object('status', 'rejected', 'reason', trim(_rejection_reason)), v_caller_id);
		return jsonb_build_object('success', true, 'action', 'rejected', 'license_id', _license_id);
	end if;

	update public.referee_licenses set verification_status = 'verified', rejection_reason = null, reviewed_by = v_caller_id, reviewed_at = now() where id = _license_id;

	select license_level into v_highest
	from public.referee_licenses
	where referee_id = v_referee.id and verification_status = 'verified'
	order by case license_level
		when 'fifa' then 4
		when 'c1_national' then 3
		when 'c2_provincial' then 2
		else 1
	end desc, issued_date desc
	limit 1;

	if v_referee.registration_number is null then
		v_registration_number := 'WST-PSSI-SS-' || to_char(current_date, 'YYYY') || '-' || lpad((nextval('public.referee_registration_seq')::text), 4, '0');
	else
		v_registration_number := v_referee.registration_number;
	end if;

	update public.referees set
		status = 'verified', highest_license_level = coalesce(v_highest, v_license.license_level),
		registration_number = v_registration_number, updated_at = now()
	where id = v_referee.id;

	insert into public.user_roles (user_id, role)
	values (v_referee.user_id, 'referee'::public.app_role)
	on conflict (user_id, role) do nothing;

	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	values ('referee_licenses', _license_id, 'STATUS_CHANGE', jsonb_build_object('status', 'verified', 'registration_number', v_registration_number, 'highest_license', coalesce(v_highest, v_license.license_level)::text), v_caller_id);
	return jsonb_build_object('success', true, 'action', 'verified', 'license_id', _license_id, 'registration_number', v_registration_number);
end;
$$;
revoke all on function public.review_referee_license(uuid, text, text) from public, anon;
grant execute on function public.review_referee_license(uuid, text, text) to authenticated;

create or replace function public.assign_match_officials(
	_match_id uuid,
	_referee_id uuid,
	_ar1_id uuid default null,
	_ar2_id uuid default null,
	_fourth_official_id uuid default null,
	_match_commissioner_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
	v_caller_id uuid := auth.uid();
	v_match record;
	v_referee_user uuid;
	v_ar1_user uuid;
	v_ar2_user uuid;
	v_fourth_user uuid;
	v_commissioner_user uuid;
begin
	if v_caller_id is null then raise exception 'Akses ditolak: pengguna belum masuk.' using errcode='42501'; end if;
	select * into v_match from public.matches where id = _match_id;
	if not found then raise exception 'Pertandingan tidak ditemukan.' using errcode='P0002'; end if;

	if not (
		public.has_role(v_caller_id, 'platform_super_admin'::public.app_role)
		or public.has_role(v_caller_id, 'pssi_provincial_admin'::public.app_role)
		or public.has_role(v_caller_id, 'pssi_regional_admin'::public.app_role)
		or exists (
			select 1 from public.competitions c
			join public.organization_memberships om on om.organization_id = c.organization_id
			where c.id = v_match.competition_id and om.user_id = v_caller_id and om.status = 'active'
		)
	) then raise exception 'Akses ditolak: penugasan perangkat memerlukan panitia kompetisi atau admin PSSI.' using errcode='42501'; end if;

	select r.user_id into v_referee_user from public.referees r
	where r.id = _referee_id or r.user_id = _referee_id;
	if v_referee_user is null or not exists (
		select 1 from public.referees r join public.referee_licenses rl on rl.referee_id = r.id
		where r.user_id = v_referee_user and r.status = 'verified' and rl.verification_status = 'verified'
		and (rl.expiry_date is null or rl.expiry_date >= current_date)
	) then raise exception 'Wasit utama tidak terverifikasi atau lisensi sudah tidak aktif.' using errcode='22023'; end if;

	select r.user_id into v_ar1_user from public.referees r where r.id = _ar1_id or r.user_id = _ar1_id;
	select r.user_id into v_ar2_user from public.referees r where r.id = _ar2_id or r.user_id = _ar2_id;
	select r.user_id into v_fourth_user from public.referees r where r.id = _fourth_official_id or r.user_id = _fourth_official_id;
	v_commissioner_user := _match_commissioner_id;

	if v_ar1_user is not null and not exists (
		select 1 from public.referees r join public.referee_licenses rl on rl.referee_id=r.id
		where r.user_id=v_ar1_user and r.status='verified' and rl.verification_status='verified'
		and (rl.expiry_date is null or rl.expiry_date >= current_date)
	) then raise exception 'Asisten wasit 1 tidak memiliki lisensi aktif.' using errcode='22023'; end if;
	if v_ar2_user is not null and not exists (
		select 1 from public.referees r join public.referee_licenses rl on rl.referee_id=r.id
		where r.user_id=v_ar2_user and r.status='verified' and rl.verification_status='verified'
		and (rl.expiry_date is null or rl.expiry_date >= current_date)
	) then raise exception 'Asisten wasit 2 tidak memiliki lisensi aktif.' using errcode='22023'; end if;
	if v_fourth_user is not null and not exists (
		select 1 from public.referees r join public.referee_licenses rl on rl.referee_id=r.id
		where r.user_id=v_fourth_user and r.status='verified' and rl.verification_status='verified'
		and (rl.expiry_date is null or rl.expiry_date >= current_date)
	) then raise exception 'Official keempat tidak memiliki lisensi aktif.' using errcode='22023'; end if;

	update public.matches set
		referee_user_id = v_referee_user,
		assistant_referee_1_user_id = v_ar1_user,
		assistant_referee_2_user_id = v_ar2_user,
		fourth_official_user_id = v_fourth_user,
		match_commissioner_user_id = v_commissioner_user,
		updated_at = now()
	where id = _match_id;

	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	values ('matches', _match_id, 'UPDATE', jsonb_build_object('referee_user_id', v_referee_user, 'assistant_referee_1_user_id', v_ar1_user, 'assistant_referee_2_user_id', v_ar2_user, 'fourth_official_user_id', v_fourth_user, 'match_commissioner_user_id', v_commissioner_user), v_caller_id);
	return jsonb_build_object('success', true, 'match_id', _match_id);
end;
$$;
revoke all on function public.assign_match_officials(uuid, uuid, uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.assign_match_officials(uuid, uuid, uuid, uuid, uuid, uuid) to authenticated;
