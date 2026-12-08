-- Migration: Sprint 11 - Coach Profile Foundation, License Management, and Storage
-- Description: Skema pelatih, riwayat lisensi kepelatihan APSSI/PSSI/AFC, bucket sertifikat privat, dan RLS.

do $$
begin
	if not exists (select 1 from pg_type where typname = 'coach_license_level') then
		create type public.coach_license_level as enum (
			'd_national', 'c_afc_pssi', 'b_afc_pssi', 'a_afc_pssi',
			'pro_afc', 'gk_level_1', 'gk_level_2', 'fitness_level_1'
		);
	end if;
	if not exists (select 1 from pg_type where typname = 'coach_status') then
		create type public.coach_status as enum ('draft', 'pending', 'verified', 'suspended', 'rejected');
	end if;
end;
$$;

create table if not exists public.coaches (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null unique references public.profiles(id) on delete cascade,
	football_id uuid not null unique references public.football_ids(id) on delete restrict,
	apssi_kta_number text unique,
	highest_license public.coach_license_level not null default 'd_national',
	specialization text not null default 'Head Coach' check (specialization in ('Head Coach', 'Youth Development', 'Goalkeeping', 'Fitness', 'Assistant Coach')),
	coaching_philosophy text,
	years_of_experience integer not null default 0 check (years_of_experience >= 0 and years_of_experience <= 60),
	status public.coach_status not null default 'pending',
	verified_by uuid references public.profiles(id) on delete set null,
	verified_at timestamptz,
	rejection_reason text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index if not exists idx_coaches_user_id on public.coaches(user_id);
create index if not exists idx_coaches_status on public.coaches(status);
create index if not exists idx_coaches_highest_license on public.coaches(highest_license);

create table if not exists public.coach_licenses (
	id uuid primary key default gen_random_uuid(),
	coach_id uuid not null references public.coaches(id) on delete cascade,
	license_level public.coach_license_level not null,
	issuing_body text not null default 'PSSI / AFC',
	certificate_number text not null,
	certificate_hash text not null,
	certificate_file_path text not null,
	issued_date date not null,
	expiry_date date,
	verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected', 'expired')),
	verified_by uuid references public.profiles(id) on delete set null,
	verified_at timestamptz,
	rejection_reason text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	unique (coach_id, license_level, certificate_number)
);

create index if not exists idx_coach_licenses_coach_id on public.coach_licenses(coach_id);
create index if not exists idx_coach_licenses_status on public.coach_licenses(verification_status);
create index if not exists idx_coach_licenses_hash on public.coach_licenses(certificate_hash);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('coach-certificates', 'coach-certificates', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update set
	public = false,
	file_size_limit = 5242880,
	allowed_mime_types = array['image/jpeg', 'image/png', 'application/pdf'];

alter table public.coaches enable row level security;
alter table public.coach_licenses enable row level security;

revoke all on public.coaches from anon, public;
grant select, insert, update on public.coaches to authenticated;
revoke all on public.coach_licenses from anon, public;
grant select, insert, update on public.coach_licenses to authenticated;

DO $$
BEGIN
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='coaches' and policyname='coaches read own profile') then
		create policy "coaches read own profile" on public.coaches for select to authenticated using (user_id = (select auth.uid()));
	end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='coaches' and policyname='public read verified coaches') then
		create policy "public read verified coaches" on public.coaches for select to anon, authenticated using (status = 'verified');
	end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='coaches' and policyname='apssi admins manage coaches') then
		create policy "apssi admins manage coaches" on public.coaches for all to authenticated using (
			public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
			or public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role)
			or public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role)
		);
	end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='coach_licenses' and policyname='coaches read own licenses') then
		create policy "coaches read own licenses" on public.coach_licenses for select to authenticated using (
			exists (select 1 from public.coaches c where c.id = coach_licenses.coach_id and c.user_id = (select auth.uid()))
		);
	end if;
	if not exists (select 1 from pg_policies where schemaname='public' and tablename='coach_licenses' and policyname='apssi admins manage coach licenses') then
		create policy "apssi admins manage coach licenses" on public.coach_licenses for all to authenticated using (
			public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
			or public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role)
			or public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role)
		);
	end if;
END;
$$;

DO $$
BEGIN
	if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='coaches upload certificate files') then
		create policy "coaches upload certificate files" on storage.objects for insert to authenticated with check (
			bucket_id = 'coach-certificates' and (storage.foldername(name))[1] = (select auth.uid())::text
		);
	end if;
	if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='coaches read own certificate files') then
		create policy "coaches read own certificate files" on storage.objects for select to authenticated using (
			bucket_id = 'coach-certificates'
			and (
				(storage.foldername(name))[1] = (select auth.uid())::text
				or public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
				or public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role)
				or public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role)
			)
		);
	end if;
END;
$$;

create or replace function public.register_coach_profile(
	_specialization text default 'Head Coach',
	_coaching_philosophy text default null,
	_years_of_experience integer default 0
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	v_user_id uuid := auth.uid();
	v_football_id uuid;
	v_fid_status public.football_id_status;
	v_coach_id uuid;
begin
	if v_user_id is null then
		raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501';
	end if;

	select fid.id, fid.status into v_football_id, v_fid_status
	from public.football_ids fid where fid.user_id = v_user_id;
	if v_football_id is null or v_fid_status != 'active' then
		raise exception 'Pendaftaran pelatih wajib memiliki Football ID dengan status aktif.' using errcode = '42501';
	end if;
	if _years_of_experience < 0 or _years_of_experience > 60 then
		raise exception 'Pengalaman melatih harus antara 0 sampai 60 tahun.' using errcode = '22023';
	end if;

	insert into public.coaches (user_id, football_id, specialization, coaching_philosophy, years_of_experience, status)
	values (v_user_id, v_football_id, coalesce(_specialization, 'Head Coach'), nullif(trim(_coaching_philosophy), ''), _years_of_experience, 'pending')
	on conflict (user_id) do update set
		specialization = excluded.specialization,
		coaching_philosophy = excluded.coaching_philosophy,
		years_of_experience = excluded.years_of_experience,
		updated_at = now()
	returning id into v_coach_id;

	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	values ('coaches', v_coach_id, 'INSERT', jsonb_build_object('specialization', _specialization, 'years_of_experience', _years_of_experience, 'reason', 'Registrasi mandiri profil pelatih APSSI'), v_user_id);
	return v_coach_id;
end;
$$;
revoke all on function public.register_coach_profile(text, text, integer) from public, anon;
grant execute on function public.register_coach_profile(text, text, integer) to authenticated;

create or replace function public.submit_coach_license(
	_coach_id uuid,
	_license_level public.coach_license_level,
	_issuing_body text,
	_certificate_number text,
	_certificate_hash text,
	_certificate_file_path text,
	_issued_date date,
	_expiry_date date default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	v_user_id uuid := auth.uid();
	v_license_id uuid;
	v_duplicate_id uuid;
begin
	if v_user_id is null then
		raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501';
	end if;
	if not exists (select 1 from public.coaches where id = _coach_id and user_id = v_user_id) then
		raise exception 'Akses ditolak: Anda bukan pemilik profil pelatih ini.' using errcode = '42501';
	end if;
	if trim(_certificate_number) = '' or trim(_certificate_file_path) = '' then
		raise exception 'Nomor sertifikat dan berkas sertifikat wajib diisi.' using errcode = '22023';
	end if;
	if _issued_date > current_date then
		raise exception 'Tanggal penerbitan sertifikat tidak boleh di masa depan.' using errcode = '22023';
	end if;
	if _expiry_date is not null and _expiry_date <= _issued_date then
		raise exception 'Tanggal kadaluarsa harus setelah tanggal penerbitan.' using errcode = '22023';
	end if;

	select id into v_duplicate_id
	from public.coach_licenses
	where certificate_hash = _certificate_hash
		and verification_status = 'verified'
		and coach_id != _coach_id
	limit 1;
	if v_duplicate_id is not null then
		raise exception 'Peringatan: Berkas sertifikat ini telah terdaftar dan terverifikasi atas nama pelatih lain.' using errcode = '23505';
	end if;

	insert into public.coach_licenses (
		coach_id, license_level, issuing_body, certificate_number, certificate_hash,
		certificate_file_path, issued_date, expiry_date, verification_status
	)
	values (
		_coach_id, _license_level, coalesce(nullif(trim(_issuing_body), ''), 'PSSI / AFC'),
		trim(_certificate_number), trim(_certificate_hash), trim(_certificate_file_path),
		_issued_date, _expiry_date, 'pending'
	)
	returning id into v_license_id;

	update public.coaches set status = 'pending', updated_at = now() where id = _coach_id;

	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	values ('coach_licenses', v_license_id, 'INSERT', jsonb_build_object('license_level', _license_level, 'certificate_number', _certificate_number, 'reason', 'Pengajuan berkas sertifikat lisensi kepelatihan baru'), v_user_id);
	return v_license_id;
end;
$$;
revoke all on function public.submit_coach_license(uuid, public.coach_license_level, text, text, text, text, date, date) from public, anon;
grant execute on function public.submit_coach_license(uuid, public.coach_license_level, text, text, text, text, date, date) to authenticated;
