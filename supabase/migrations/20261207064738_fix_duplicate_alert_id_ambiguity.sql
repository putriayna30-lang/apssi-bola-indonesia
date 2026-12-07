create or replace function public.check_identity_duplicate_alerts(_verification_id uuid)
returns table (
	id uuid,
	full_name text,
	created_at timestamptz,
	status text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
	v_target public.identity_verifications%rowtype;
	v_approval_id uuid;
begin
	select iv.* into v_target
	from public.identity_verifications as iv
	where iv.id = _verification_id;
	if not found then
		raise exception 'Pengajuan verifikasi tidak ditemukan.' using errcode = '22023';
	end if;

	select ga.id into v_approval_id
	from public.governance_approvals ga
	where ga.entity_type = 'identity_verification'
		and ga.entity_id = _verification_id
	order by ga.created_at desc
	limit 1;
	if v_approval_id is null or not public.can_access_identity_approval(v_approval_id) then
		raise exception 'Tidak berwenang melihat peringatan duplikasi ini.' using errcode = '42501';
	end if;
	if v_target.document_number_hash is null then
		return;
	end if;

	return query
	select other.id, other.full_name, other.created_at, other.status
	from public.identity_verifications other
	where other.document_number_hash = v_target.document_number_hash
		and other.id <> v_target.id
		and other.user_id <> v_target.user_id
	order by other.created_at desc;
end;
$$;
revoke all on function public.check_identity_duplicate_alerts(uuid) from public, anon;
grant execute on function public.check_identity_duplicate_alerts(uuid) to authenticated;
