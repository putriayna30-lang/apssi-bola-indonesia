-- Fix Sprint 20 queue return types for auth email and regency name.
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
		p.full_name::text,
		u.email::text,
		rg.name::text,
		cl.license_level,
		cl.certificate_number,
		cl.certificate_file_path,
		cl.issued_date,
		cl.expiry_date,
		cl.verification_status::text,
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
