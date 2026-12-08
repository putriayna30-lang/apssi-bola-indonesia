-- Migration: Sprint 12 - Coach License Verification RPC, Queue Function, and KTA Auto-Issuance
-- Description: RPC review_coach_license, get_apssi_license_verification_queue, penugasan role coach otomatis, dan isolasi hak akses APSSI.

create or replace function public.get_apssi_license_verification_queue(
	_status text default 'pending'
)
returns table (
	license_id uuid,
	coach_id uuid,
	coach_user_id uuid,
	coach_full_name text,
	football_id_code text,
	coach_regency text,
	coach_specialization text,
	coach_years_of_experience integer,
	coach_status text,
	apssi_kta_number text,
	license_level public.coach_license_level,
	issuing_body text,
	certificate_number text,
	certificate_file_path text,
	issued_date date,
	expiry_date date,
	license_status text,
	license_rejection_reason text,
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
		or public.has_role(v_caller_id, 'apssi_provincial_admin'::public.app_role)
		or public.has_role(v_caller_id, 'apssi_regional_admin'::public.app_role)
	) then
		raise exception 'Akses ditolak: Verifikasi lisensi pelatih merupakan wewenang eksklusif Administrator APSSI.' using errcode = '42501';
	end if;

	return query
	select
		cl.id,
		c.id,
		c.user_id,
		p.full_name,
		fid.code,
		p.regency,
		c.specialization,
		c.years_of_experience,
		c.status::text,
		c.apssi_kta_number,
		cl.license_level,
		cl.issuing_body,
		cl.certificate_number,
		cl.certificate_file_path,
		cl.issued_date,
		cl.expiry_date,
		cl.verification_status,
		cl.rejection_reason,
		cl.created_at
	from public.coach_licenses cl
	join public.coaches c on c.id = cl.coach_id
	join public.profiles p on p.id = c.user_id
	left join public.football_ids fid on fid.id = c.football_id
	where (_status is null or cl.verification_status = _status)
	order by cl.created_at desc;
end;
$$;
revoke all on function public.get_apssi_license_verification_queue(text) from public, anon;
grant execute on function public.get_apssi_license_verification_queue(text) to authenticated;

create or replace function public.review_coach_license(
	_license_id uuid,
	_action text,
	_rejection_reason text default null,
	_custom_kta_number text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
	v_caller_id uuid := auth.uid();
	v_license record;
	v_coach record;
	v_highest_license public.coach_license_level;
	v_new_kta text;
begin
	if v_caller_id is null then
		raise exception 'Akses ditolak: pengguna belum masuk.' using errcode = '42501';
	end if;
	if not (
		public.has_role(v_caller_id, 'platform_super_admin'::public.app_role)
		or public.has_role(v_caller_id, 'apssi_provincial_admin'::public.app_role)
		or public.has_role(v_caller_id, 'apssi_regional_admin'::public.app_role)
	) then
		raise exception 'Akses ditolak: Keputusan lisensi pelatih merupakan wewenang eksklusif Administrator APSSI.' using errcode = '42501';
	end if;
	if _action not in ('verified', 'rejected') then
		raise exception 'Aksi tidak valid. Pilihan: verified atau rejected.' using errcode = '22023';
	end if;

	select * into v_license from public.coach_licenses where id = _license_id for update;
	if not found then
		raise exception 'Sertifikat lisensi tidak ditemukan.' using errcode = 'P0002';
	end if;
	select * into v_coach from public.coaches where id = v_license.coach_id for update;
	if not found then
		raise exception 'Profil pelatih tidak ditemukan.' using errcode = 'P0002';
	end if;

	if _action = 'rejected' then
		if _rejection_reason is null or length(trim(_rejection_reason)) < 10 then
			raise exception 'Penolakan lisensi wajib menyertakan alasan minimal 10 karakter.' using errcode = '22023';
		end if;
		update public.coach_licenses
		set verification_status = 'rejected', rejection_reason = trim(_rejection_reason),
			verified_by = v_caller_id, verified_at = now(), updated_at = now()
		where id = _license_id;
		if not exists (select 1 from public.coach_licenses where coach_id = v_coach.id and verification_status = 'verified') then
			update public.coaches
			set status = 'rejected', rejection_reason = trim(_rejection_reason), updated_at = now()
			where id = v_coach.id;
		end if;
		insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
		values ('coach_licenses', _license_id, 'STATUS_CHANGE', jsonb_build_object('status', 'rejected', 'reason', trim(_rejection_reason)), v_caller_id);
		return jsonb_build_object('success', true, 'action', 'rejected', 'license_id', _license_id);
	end if;

	update public.coach_licenses
	set verification_status = 'verified', rejection_reason = null,
		verified_by = v_caller_id, verified_at = now(), updated_at = now()
	where id = _license_id;

	select license_level into v_highest_license
	from public.coach_licenses
	where coach_id = v_coach.id and verification_status = 'verified'
	order by
		case license_level
			when 'pro_afc' then 10
			when 'a_afc_pssi' then 9
			when 'b_afc_pssi' then 8
			when 'c_afc_pssi' then 7
			when 'd_national' then 6
			when 'gk_level_2' then 5
			when 'gk_level_1' then 4
			when 'fitness_level_1' then 3
			else 1
		end desc,
		issued_date desc
	limit 1;

	v_new_kta := v_coach.apssi_kta_number;
	if v_new_kta is null then
		v_new_kta := coalesce(
			nullif(trim(_custom_kta_number), ''),
			'APSSI-SS-' || to_char(current_date, 'YYYY') || '-' || lpad((floor(random() * 8999) + 1000)::text, 4, '0')
		);
	end if;

	update public.coaches
	set status = 'verified', highest_license = coalesce(v_highest_license, v_license.license_level),
		apssi_kta_number = v_new_kta, verified_by = v_caller_id, verified_at = now(),
		rejection_reason = null, updated_at = now()
	where id = v_coach.id;

	insert into public.user_roles (user_id, role)
	values (v_coach.user_id, 'coach'::public.app_role)
	on conflict (user_id, role) do nothing;

	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	values ('coach_licenses', _license_id, 'STATUS_CHANGE', jsonb_build_object('status', 'verified', 'highest_license', v_highest_license, 'kta_number', v_new_kta), v_caller_id);

	return jsonb_build_object('success', true, 'action', 'verified', 'license_id', _license_id,
		'highest_license', v_highest_license, 'apssi_kta_number', v_new_kta);
end;
$$;
revoke all on function public.review_coach_license(uuid, text, text, text) from public, anon;
grant execute on function public.review_coach_license(uuid, text, text, text) to authenticated;
