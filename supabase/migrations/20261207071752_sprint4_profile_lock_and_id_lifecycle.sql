alter table public.football_ids
	add column updated_at timestamptz not null default now();

create or replace function public.prevent_verified_profile_name_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
	if old.id = (select auth.uid())
		and not public.has_role(old.id, 'platform_super_admin'::public.app_role)
		and new.full_name is distinct from old.full_name
		and (
			exists (
				select 1 from public.identity_verifications iv
				where iv.user_id = old.id and iv.status = 'verified'
			)
			or exists (
				select 1 from public.football_ids fi
				where fi.user_id = old.id and fi.status = 'active'
			)
		) then
		raise exception 'Nama profil telah diverifikasi dan dikunci sesuai dokumen resmi. Perubahan nama hanya dapat diajukan melalui prosedur koreksi administrasi.'
			using errcode = '42501';
	end if;
	return new;
end;
$$;
revoke all on function public.prevent_verified_profile_name_change() from public, anon, authenticated;

create trigger profiles_prevent_verified_name_change
before update of full_name on public.profiles
for each row
execute function public.prevent_verified_profile_name_change();

create or replace function public.search_football_ids(_query text)
returns table (
	id uuid,
	user_id uuid,
	code text,
	status public.football_id_status,
	full_name text,
	regency text,
	institution text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_regency text;
	v_pssi_provincial boolean;
	v_apssi_provincial boolean;
	v_pssi_regional boolean;
	v_apssi_regional boolean;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;

	v_pssi_provincial := public.has_role(v_actor, 'pssi_provincial_admin'::public.app_role);
	v_apssi_provincial := public.has_role(v_actor, 'apssi_provincial_admin'::public.app_role);
	v_pssi_regional := public.has_role(v_actor, 'pssi_regional_admin'::public.app_role);
	v_apssi_regional := public.has_role(v_actor, 'apssi_regional_admin'::public.app_role);
	if not (v_pssi_provincial or v_apssi_provincial or v_pssi_regional or v_apssi_regional
		or public.has_role(v_actor, 'platform_super_admin'::public.app_role)) then
		raise exception 'Tidak berwenang mencari Football ID.' using errcode = '42501';
	end if;
	if length(btrim(coalesce(_query, ''))) < 2 then
		raise exception 'Masukkan minimal dua karakter untuk pencarian.' using errcode = '22023';
	end if;

	select p.regency into v_regency from public.profiles p where p.id = v_actor;
	return query
	select fi.id, fi.user_id, fi.code, fi.status, p.full_name, p.regency,
		case when public.has_role(fi.user_id, 'coach'::public.app_role) then 'apssi' else 'pssi' end
	from public.football_ids fi
	join public.profiles p on p.id = fi.user_id
	where (fi.code ilike '%' || btrim(_query) || '%' or p.full_name ilike '%' || btrim(_query) || '%')
		and (
			public.has_role(v_actor, 'platform_super_admin'::public.app_role)
			or (v_pssi_provincial and not public.has_role(fi.user_id, 'coach'::public.app_role))
			or (v_apssi_provincial and public.has_role(fi.user_id, 'coach'::public.app_role))
			or (v_pssi_regional and not public.has_role(fi.user_id, 'coach'::public.app_role) and p.regency = v_regency)
			or (v_apssi_regional and public.has_role(fi.user_id, 'coach'::public.app_role) and p.regency = v_regency)
		)
	order by p.full_name
	limit 25;
end;
$$;
revoke all on function public.search_football_ids(text) from public, anon;
grant execute on function public.search_football_ids(text) to authenticated;

create or replace function public.manage_football_id_status(
	_football_id uuid,
	_target_status text,
	_reason text,
	_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_target public.football_ids%rowtype;
	v_owner_regency text;
	v_actor_regency text;
	v_owner_is_coach boolean;
	v_is_super_admin boolean;
	v_is_provincial boolean;
	v_is_regional boolean;
	v_org_authorized boolean;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _target_status is null or _target_status not in ('suspended', 'revoked', 'active') then
		raise exception 'Status Football ID tidak valid.' using errcode = '22023';
	end if;
	if length(btrim(coalesce(_reason, ''))) < 10 then
		raise exception 'Alasan resmi wajib diisi minimal 10 karakter.' using errcode = '22023';
	end if;

	select fi.* into v_target
	from public.football_ids fi
	where fi.id = _football_id
	for update;
	if not found then
		raise exception 'Football ID tidak ditemukan.' using errcode = '22023';
	end if;
	select p.regency into v_owner_regency from public.profiles p where p.id = v_target.user_id;
	select p.regency into v_actor_regency from public.profiles p where p.id = v_actor;
	v_owner_is_coach := public.has_role(v_target.user_id, 'coach'::public.app_role);
	v_is_super_admin := public.has_role(v_actor, 'platform_super_admin'::public.app_role);
	v_is_provincial := case when v_owner_is_coach
		then public.has_role(v_actor, 'apssi_provincial_admin'::public.app_role)
		else public.has_role(v_actor, 'pssi_provincial_admin'::public.app_role)
	end;
	v_is_regional := case when v_owner_is_coach
		then public.has_role(v_actor, 'apssi_regional_admin'::public.app_role)
		else public.has_role(v_actor, 'pssi_regional_admin'::public.app_role)
	end;
	v_org_authorized := v_is_super_admin or v_is_provincial or (v_is_regional and v_actor_regency = v_owner_regency);

	if _target_status = 'revoked' then
		if not (v_is_super_admin or v_is_provincial) then
			raise exception 'Pencabutan permanen hanya dapat dilakukan Admin Provinsi atau Admin Platform.' using errcode = '42501';
		end if;
	elsif not v_org_authorized then
		raise exception 'Tidak berwenang mengelola Football ID pada instansi atau wilayah ini.' using errcode = '42501';
	end if;

	if v_target.status = 'revoked' and _target_status <> 'revoked' then
		raise exception 'Football ID yang telah dicabut permanen tidak dapat diaktifkan kembali.' using errcode = '22023';
	end if;
	if _target_status = 'active' and v_target.status <> 'suspended' then
		raise exception 'Hanya Football ID yang ditangguhkan yang dapat direaktivasi.' using errcode = '22023';
	end if;
	if _target_status = 'suspended' and v_target.status not in ('active', 'pending') then
		raise exception 'Status Football ID tidak dapat ditangguhkan dari status saat ini.' using errcode = '22023';
	end if;

	update public.football_ids
	set status = _target_status::public.football_id_status, updated_at = now()
	where id = v_target.id;
	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'football_ids', v_target.id, 'STATUS_CHANGE',
		jsonb_build_object('status', v_target.status),
		jsonb_build_object('status', _target_status, 'reason', btrim(_reason), 'notes', _notes),
		v_actor
	);
end;
$$;
revoke all on function public.manage_football_id_status(uuid, text, text, text) from public, anon;
grant execute on function public.manage_football_id_status(uuid, text, text, text) to authenticated;

create or replace function public.get_duplicate_investigation_details(_verification_id uuid)
returns table (
	id uuid,
	user_id uuid,
	full_name text,
	birth_date date,
	city_id text,
	status text,
	document_type text,
	document_file_path text,
	created_at timestamptz,
	football_id_code text,
	case_kind text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
	v_target public.identity_verifications%rowtype;
	v_scope text;
	v_is_super_admin boolean := public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role);
begin
	if (select auth.uid()) is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	select iv.* into v_target
	from public.identity_verifications iv
	where iv.id = _verification_id;
	if not found then
		raise exception 'Pengajuan verifikasi tidak ditemukan.' using errcode = '22023';
	end if;
	select ga.target_scope into v_scope
	from public.governance_approvals ga
	where ga.entity_type = 'identity_verification' and ga.entity_id = v_target.id
	order by ga.created_at desc limit 1;
	if not v_is_super_admin and not (
		(v_scope like 'pssi_%' and public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role))
		or (v_scope like 'apssi_%' and public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role))
	) then
		raise exception 'Investigasi duplikasi hanya dapat diakses Admin Provinsi instansi terkait.' using errcode = '42501';
	end if;
	if v_target.document_number_hash is null then
		raise exception 'Hash dokumen tidak tersedia untuk investigasi.' using errcode = '22023';
	end if;

	return query
	select result.id, result.user_id, result.full_name, result.birth_date, result.city_id, result.status,
		result.document_type, result.document_file_path, result.created_at, result.code, result.case_kind
	from (
		select iv.id, iv.user_id, iv.full_name, iv.birth_date, iv.city_id, iv.status, iv.document_type,
			iv.document_file_path, iv.created_at, fi.code,
			case when iv.id = v_target.id then 'current' else 'conflict' end as case_kind
		from public.identity_verifications iv
		left join public.football_ids fi on fi.user_id = iv.user_id
		where iv.document_number_hash = v_target.document_number_hash
			and iv.user_id <> v_target.user_id
		union all
		select iv.id, iv.user_id, iv.full_name, iv.birth_date, iv.city_id, iv.status, iv.document_type,
			iv.document_file_path, iv.created_at, fi.code, 'current' as case_kind
		from public.identity_verifications iv
		left join public.football_ids fi on fi.user_id = iv.user_id
		where iv.id = v_target.id
	) as result
	order by case when result.case_kind = 'current' then 0 else 1 end, result.created_at desc;
end;
$$;
revoke all on function public.get_duplicate_investigation_details(uuid) from public, anon;
grant execute on function public.get_duplicate_investigation_details(uuid) to authenticated;

create or replace function public.resolve_identity_duplicate(
	_pending_verification_id uuid,
	_conflicting_verification_id uuid,
	_action text,
	_justification text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_pending public.identity_verifications%rowtype;
	v_conflict public.identity_verifications%rowtype;
	v_pending_approval public.governance_approvals%rowtype;
	v_conflict_fid public.football_ids%rowtype;
	v_pending_fid public.football_ids%rowtype;
	v_scope text;
	v_is_super_admin boolean;
	v_org_admin boolean;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _action is null or _action not in ('reject_duplicate', 'replace_and_archive_old', 'confirm_both_valid_exception') then
		raise exception 'Tindakan resolusi duplikasi tidak valid.' using errcode = '22023';
	end if;
	if length(btrim(coalesce(_justification, ''))) < 10 then
		raise exception 'Justifikasi berita acara wajib diisi minimal 10 karakter.' using errcode = '22023';
	end if;

	select iv.* into v_pending from public.identity_verifications iv
	where iv.id = _pending_verification_id for update;
	select iv.* into v_conflict from public.identity_verifications iv
	where iv.id = _conflicting_verification_id for update;
	if v_pending.id is null or v_conflict.id is null or v_pending.id = v_conflict.id
		or v_pending.user_id = v_conflict.user_id
		or v_pending.document_number_hash is null
		or v_pending.document_number_hash is distinct from v_conflict.document_number_hash
		or v_pending.status <> 'under_review' then
		raise exception 'Dua pengajuan tidak cocok untuk resolusi duplikasi.' using errcode = '22023';
	end if;
	if _action <> 'reject_duplicate' and v_conflict.status <> 'verified' then
		raise exception 'Akun konflik harus memiliki identitas terverifikasi.' using errcode = '22023';
	end if;

	select ga.* into v_pending_approval from public.governance_approvals ga
	where ga.entity_type = 'identity_verification' and ga.entity_id = v_pending.id
		and ga.requester_id = v_pending.user_id and ga.status in ('pending', 'more_info_needed')
	order by ga.created_at desc limit 1 for update;
	if not found then
		raise exception 'Tiket pengajuan baru tidak ditemukan.' using errcode = '22023';
	end if;
	v_scope := v_pending_approval.target_scope;
	v_is_super_admin := public.has_role(v_actor, 'platform_super_admin'::public.app_role);
	v_org_admin := case when v_scope like 'apssi_%'
		then public.has_role(v_actor, 'apssi_provincial_admin'::public.app_role)
		else public.has_role(v_actor, 'pssi_provincial_admin'::public.app_role)
	end;
	if not v_is_super_admin and not v_org_admin then
		raise exception 'Resolusi duplikasi hanya dapat dilakukan Admin Provinsi instansi terkait.' using errcode = '42501';
	end if;
	if v_pending_approval.target_scope not like 'pssi_%' and v_pending_approval.target_scope not like 'apssi_%' then
		raise exception 'Tiket harus ditugaskan ke instansi PSSI atau APSSI sebelum diputus.' using errcode = '22023';
	end if;
	if not v_is_super_admin and public.has_role(v_conflict.user_id, 'coach'::public.app_role)
		is distinct from (v_pending_approval.target_scope like 'apssi_%') then
		raise exception 'Resolusi lintas instansi memerlukan Admin Platform.' using errcode = '42501';
	end if;

	if _action = 'reject_duplicate' then
		update public.identity_verifications set status = 'rejected', rejection_reason = btrim(_justification),
			verified_by = v_actor, verified_at = now() where id = v_pending.id;
		update public.governance_approvals set status = 'rejected', reviewed_by = v_actor, notes = btrim(_justification)
		where id = v_pending_approval.id;
	elsif _action = 'replace_and_archive_old' then
		update public.identity_verifications set status = 'rejected', rejection_reason = 'Digantikan setelah resolusi duplikasi provinsi.',
			verified_by = v_actor, verified_at = now() where id = v_conflict.id;
		select fi.* into v_conflict_fid from public.football_ids fi where fi.user_id = v_conflict.user_id for update;
		if found and v_conflict_fid.status <> 'revoked' then
			update public.football_ids set status = 'suspended', updated_at = now() where id = v_conflict_fid.id;
			insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
			values ('football_ids', v_conflict_fid.id, 'STATUS_CHANGE', jsonb_build_object('status', v_conflict_fid.status),
				jsonb_build_object('status', 'suspended', 'reason', btrim(_justification), 'resolution', _action), v_actor);
		end if;
		update public.identity_verifications set status = 'verified', verified_by = v_actor, verified_at = now(), rejection_reason = null
		where id = v_pending.id;
		update public.governance_approvals set status = 'approved', reviewed_by = v_actor, notes = btrim(_justification)
		where id = v_pending_approval.id;
		select fi.* into v_pending_fid from public.football_ids fi where fi.user_id = v_pending.user_id for update;
		if not found or v_pending_fid.status not in ('pending', 'suspended') then
			raise exception 'Football ID pemohon tidak tersedia untuk aktivasi.' using errcode = '22023';
		end if;
		update public.football_ids set status = 'active', issued_at = coalesce(issued_at, now()), updated_at = now()
		where id = v_pending_fid.id;
	else
		update public.identity_verifications set status = 'verified', verified_by = v_actor, verified_at = now(), rejection_reason = null
		where id = v_pending.id;
		update public.governance_approvals set status = 'approved', reviewed_by = v_actor, notes = btrim(_justification)
		where id = v_pending_approval.id;
		select fi.* into v_pending_fid from public.football_ids fi where fi.user_id = v_pending.user_id for update;
		if not found or v_pending_fid.status not in ('pending', 'suspended') then
			raise exception 'Football ID pemohon tidak tersedia untuk aktivasi.' using errcode = '22023';
		end if;
		update public.football_ids set status = 'active', issued_at = coalesce(issued_at, now()), updated_at = now()
		where id = v_pending_fid.id;
	end if;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values
		('identity_verifications', v_pending.id, 'STATUS_CHANGE', jsonb_build_object('status', v_pending.status),
			jsonb_build_object('status', case when _action = 'reject_duplicate' then 'rejected' else 'verified' end,
				'action', _action, 'conflicting_verification_id', v_conflict.id, 'justification', btrim(_justification)), v_actor),
		('identity_verifications', v_conflict.id, 'STATUS_CHANGE', jsonb_build_object('status', v_conflict.status),
			jsonb_build_object('status', case when _action = 'replace_and_archive_old' then 'rejected' else v_conflict.status end,
				'action', _action, 'justification', btrim(_justification)), v_actor),
		('governance_approvals', v_pending_approval.id, 'STATUS_CHANGE', jsonb_build_object('status', v_pending_approval.status),
			jsonb_build_object('status', case when _action = 'reject_duplicate' then 'rejected' else 'approved' end,
				'action', _action, 'justification', btrim(_justification)), v_actor);
end;
$$;
revoke all on function public.resolve_identity_duplicate(uuid, uuid, text, text) from public, anon;
grant execute on function public.resolve_identity_duplicate(uuid, uuid, text, text) to authenticated;