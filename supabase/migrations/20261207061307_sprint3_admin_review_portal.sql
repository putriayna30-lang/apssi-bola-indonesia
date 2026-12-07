create index identity_verifications_verified_hash_idx
	on public.identity_verifications (document_number_hash)
	where status = 'verified' and document_number_hash is not null;

create or replace function public.can_access_identity_approval(_approval_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
	select exists (
		select 1
		from public.governance_approvals ga
		where ga.id = _approval_id
			and (
				ga.entity_type <> 'identity_verification'
				or exists (
					select 1 from public.identity_verifications iv
					where iv.id = ga.entity_id
						and iv.user_id = ga.requester_id
						and iv.city_id = ga.scope_city_id
				)
			)
			and case ga.target_scope
				when 'platform' then
					public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
				when 'pssi_regional' then
					public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
					or public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role)
					or (
						public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role)
						and exists (
							select 1 from public.profiles p
							where p.id = (select auth.uid()) and p.regency = ga.scope_city_id
						)
					)
				when 'pssi_provincial' then
					public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
					or public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role)
				when 'apssi_regional' then
					public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
					or public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role)
					or (
						public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role)
						and exists (
							select 1 from public.profiles p
							where p.id = (select auth.uid()) and p.regency = ga.scope_city_id
						)
					)
				when 'apssi_provincial' then
					public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
					or public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role)
				else false
			end
	);
$$;
revoke all on function public.can_access_identity_approval(uuid) from public, anon;
grant execute on function public.can_access_identity_approval(uuid) to authenticated;

create or replace function public.can_access_identity_verification(_verification_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
	select exists (
		select 1
		from public.governance_approvals ga
		where ga.entity_type = 'identity_verification'
			and ga.entity_id = _verification_id
			and public.can_access_identity_approval(ga.id)
	);
$$;
revoke all on function public.can_access_identity_verification(uuid) from public, anon;
grant execute on function public.can_access_identity_verification(uuid) to authenticated;

create or replace function public.can_access_identity_document(_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
	v_verification_id uuid;
begin
	if (select auth.uid()) is null then
		return false;
	end if;
	if split_part(_object_name, '/', 1) = (select auth.uid())::text then
		return true;
	end if;

	select iv.id into v_verification_id
	from public.identity_verifications iv
	where iv.document_file_path = _object_name or iv.selfie_file_path = _object_name
	limit 1;

	return v_verification_id is not null
		and public.can_access_identity_verification(v_verification_id);
end;
$$;
revoke all on function public.can_access_identity_document(text) from public, anon;
grant execute on function public.can_access_identity_document(text) to authenticated;

create policy "identity verification scoped read restriction"
on public.identity_verifications as restrictive
for select to authenticated
using (
	user_id = (select auth.uid())
	or public.can_access_identity_verification(id)
);

create policy "identity verification scoped update restriction"
on public.identity_verifications as restrictive
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "governance approval scoped read restriction"
on public.governance_approvals as restrictive
for select to authenticated
using (
	requester_id = (select auth.uid())
	or public.can_access_identity_approval(id)
);

create policy "governance approval rpc-only update restriction"
on public.governance_approvals as restrictive
for update to authenticated
using (false)
with check (false);

create policy "identity documents scoped read restriction"
on storage.objects as restrictive
for select to authenticated
using (
	bucket_id <> 'identity-documents'
	or public.can_access_identity_document(name)
);

create or replace function public.assign_identity_verification_scope(
	_approval_id uuid,
	_organization text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_approval public.governance_approvals%rowtype;
	v_verification public.identity_verifications%rowtype;
	v_target_scope text;
	v_org_label text;
begin
	if v_actor is null or not public.has_role(v_actor, 'platform_super_admin'::public.app_role) then
		raise exception 'Hanya Admin Platform yang dapat menetapkan instansi tiket.' using errcode = '42501';
	end if;
	if _organization is null or _organization not in ('pssi', 'apssi') then
		raise exception 'Instansi penugasan tidak valid.' using errcode = '22023';
	end if;

	select * into v_approval
	from public.governance_approvals
	where id = _approval_id
	for update;
	if not found or v_approval.entity_type <> 'identity_verification'
		or v_approval.target_scope <> 'platform' or v_approval.status <> 'pending' then
		raise exception 'Tiket penugasan pusat tidak ditemukan atau sudah diproses.' using errcode = '22023';
	end if;

	select * into v_verification
	from public.identity_verifications
	where id = v_approval.entity_id
	for update;
	if not found or v_verification.user_id <> v_approval.requester_id
		or v_verification.city_id <> v_approval.scope_city_id
		or v_verification.status <> 'under_review' then
		raise exception 'Data verifikasi tidak cocok dengan tiket penugasan.' using errcode = '22023';
	end if;

	v_target_scope := _organization || '_regional';
	v_org_label := case _organization when 'pssi' then 'PSSI' else 'APSSI' end;
	update public.governance_approvals
	set target_scope = v_target_scope,
		notes = concat_ws(E'\n', nullif(notes, ''),
			format('[Ditugaskan ke %s pada %s oleh Admin Platform]', v_org_label, now()))
	where id = v_approval.id;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'governance_approvals', v_approval.id, 'STATUS_CHANGE',
		jsonb_build_object('target_scope', v_approval.target_scope, 'status', v_approval.status),
		jsonb_build_object('target_scope', v_target_scope, 'status', v_approval.status), v_actor
	);
end;
$$;
revoke all on function public.assign_identity_verification_scope(uuid, text) from public, anon;
grant execute on function public.assign_identity_verification_scope(uuid, text) to authenticated;

create or replace function public.review_identity_verification(
	_approval_id uuid,
	_decision text,
	_notes text,
	_rejection_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_approval public.governance_approvals%rowtype;
	v_verification public.identity_verifications%rowtype;
	v_football_id public.football_ids%rowtype;
	v_admin_regency text;
	v_is_super_admin boolean;
	v_is_regional_admin boolean;
	v_is_provincial_admin boolean;
	v_duplicate boolean;
	v_next_scope text;
	v_next_status text;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _decision is null or _decision not in ('approved', 'rejected', 'more_info_needed', 'escalated') then
		raise exception 'Keputusan review tidak valid.' using errcode = '22023';
	end if;
	if _decision = 'rejected' and length(btrim(coalesce(_rejection_reason, ''))) < 5 then
		raise exception 'Alasan penolakan wajib diisi minimal 5 karakter.' using errcode = '22023';
	end if;

	select * into v_approval
	from public.governance_approvals
	where id = _approval_id
	for update;
	if not found or v_approval.entity_type <> 'identity_verification'
		or v_approval.status not in ('pending', 'more_info_needed')
		or v_approval.target_scope not in ('pssi_regional', 'pssi_provincial', 'apssi_regional', 'apssi_provincial') then
		raise exception 'Tiket verifikasi yang menunggu review tidak ditemukan.' using errcode = '22023';
	end if;

	select regency into v_admin_regency from public.profiles where id = v_actor;
	v_is_super_admin := public.has_role(v_actor, 'platform_super_admin'::public.app_role);
	case v_approval.target_scope
		when 'pssi_regional' then
			v_is_regional_admin := public.has_role(v_actor, 'pssi_regional_admin'::public.app_role);
			v_is_provincial_admin := public.has_role(v_actor, 'pssi_provincial_admin'::public.app_role);
		when 'pssi_provincial' then
			v_is_regional_admin := public.has_role(v_actor, 'pssi_regional_admin'::public.app_role);
			v_is_provincial_admin := public.has_role(v_actor, 'pssi_provincial_admin'::public.app_role);
		when 'apssi_regional' then
			v_is_regional_admin := public.has_role(v_actor, 'apssi_regional_admin'::public.app_role);
			v_is_provincial_admin := public.has_role(v_actor, 'apssi_provincial_admin'::public.app_role);
		when 'apssi_provincial' then
			v_is_regional_admin := public.has_role(v_actor, 'apssi_regional_admin'::public.app_role);
			v_is_provincial_admin := public.has_role(v_actor, 'apssi_provincial_admin'::public.app_role);
	end case;

	if not v_is_super_admin and not v_is_provincial_admin
		and not (v_approval.target_scope in ('pssi_regional', 'apssi_regional')
			and v_is_regional_admin and v_admin_regency = v_approval.scope_city_id) then
		raise exception 'Tidak berwenang meninjau tiket pada instansi atau wilayah ini.' using errcode = '42501';
	end if;
	if _decision = 'escalated' and (not v_is_regional_admin or v_is_provincial_admin or v_is_super_admin
		or v_approval.target_scope not in ('pssi_regional', 'apssi_regional')) then
		raise exception 'Eskalasi hanya dapat dilakukan Admin Regional.' using errcode = '42501';
	end if;

	select * into v_verification
	from public.identity_verifications
	where id = v_approval.entity_id
	for update;
	if not found or v_verification.user_id <> v_approval.requester_id
		or v_verification.city_id <> v_approval.scope_city_id
		or v_verification.status <> 'under_review' then
		raise exception 'Data verifikasi tidak cocok atau tidak lagi menunggu review.' using errcode = '22023';
	end if;

	if _decision = 'approved' and v_verification.document_number_hash is not null then
		select exists (
			select 1 from public.identity_verifications other
			where other.user_id <> v_verification.user_id
				and other.id <> v_verification.id
				and other.status = 'verified'
				and other.document_number_hash = v_verification.document_number_hash
		) into v_duplicate;
		if v_duplicate and v_is_regional_admin and not v_is_provincial_admin and not v_is_super_admin then
			raise exception 'Potensi duplikat identitas terdeteksi. Hanya Admin Provinsi yang berwenang memutus verifikasi ini.' using errcode = '42501';
		end if;
	end if;

	if _decision = 'escalated' then
		v_next_scope := case v_approval.target_scope
			when 'pssi_regional' then 'pssi_provincial'
			else 'apssi_provincial'
		end;
		update public.governance_approvals
		set target_scope = v_next_scope,
			reviewed_by = v_actor,
			notes = concat_ws(E'\n', nullif(notes, ''),
				format('[Dieskalasi ke tingkat provinsi pada %s oleh %s: %s]', now(), v_actor, coalesce(nullif(btrim(_notes), ''), 'Perlu peninjauan lanjutan')))
		where id = v_approval.id;
		v_next_status := v_approval.status;
	elsif _decision = 'approved' then
		update public.governance_approvals
		set status = 'approved', reviewed_by = v_actor, notes = _notes
		where id = v_approval.id;
		update public.identity_verifications
		set status = 'verified', verified_by = v_actor, verified_at = now(), rejection_reason = null
		where id = v_verification.id;
		select * into v_football_id
		from public.football_ids
		where user_id = v_verification.user_id
		for update;
		if not found or v_football_id.status <> 'pending' then
			raise exception 'Football ID tidak tersedia untuk diaktifkan.' using errcode = '22023';
		end if;
		update public.football_ids
		set status = 'active'::public.football_id_status,
			issued_at = coalesce(issued_at, now())
		where id = v_football_id.id;
		v_next_status := 'approved';
	elsif _decision = 'rejected' then
		update public.governance_approvals
		set status = 'rejected', reviewed_by = v_actor, notes = _notes
		where id = v_approval.id;
		update public.identity_verifications
		set status = 'rejected', rejection_reason = btrim(_rejection_reason), verified_by = v_actor, verified_at = now()
		where id = v_verification.id;
		v_next_status := 'rejected';
	else
		update public.governance_approvals
		set status = 'more_info_needed', reviewed_by = v_actor, notes = _notes
		where id = v_approval.id;
		v_next_status := 'more_info_needed';
	end if;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values
		('identity_verifications', v_verification.id, 'STATUS_CHANGE',
			jsonb_build_object('status', v_verification.status),
			jsonb_build_object('status', case when _decision = 'approved' then 'verified' when _decision = 'rejected' then 'rejected' else v_verification.status end), v_actor),
		('governance_approvals', v_approval.id, 'STATUS_CHANGE',
			jsonb_build_object('status', v_approval.status, 'target_scope', v_approval.target_scope),
			jsonb_build_object('status', v_next_status, 'target_scope', coalesce(v_next_scope, v_approval.target_scope)), v_actor);
end;
$$;
revoke all on function public.review_identity_verification(uuid, text, text, text) from public, anon;
grant execute on function public.review_identity_verification(uuid, text, text, text) to authenticated;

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
	select * into v_target
	from public.identity_verifications
	where id = _verification_id;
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
