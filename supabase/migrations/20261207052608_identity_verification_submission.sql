revoke insert, update on public.identity_verifications from authenticated;

create or replace function public.submit_identity_verification(
	_document_type text,
	_document_number_hash text,
	_document_file_path text,
	_selfie_file_path text,
	_full_name text,
	_birth_date date,
	_city_id text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	v_user_id uuid := (select auth.uid());
	v_verification_id uuid;
	v_existing_id uuid;
	v_existing_status text;
	v_action text;
begin
	if v_user_id is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;

	if _document_type is null or _document_type not in ('ktp', 'kia', 'kartu_keluarga', 'akte_kelahiran', 'paspor') then
		raise exception 'Jenis dokumen tidak valid' using errcode = '22023';
	end if;
	if _document_number_hash is not null and _document_number_hash !~ '^[0-9a-f]{64}$' then
		raise exception 'Hash nomor dokumen tidak valid' using errcode = '22023';
	end if;
	if _full_name is null or length(btrim(_full_name)) < 2 or length(btrim(_full_name)) > 100 then
		raise exception 'Nama lengkap tidak valid' using errcode = '22023';
	end if;
	if _birth_date is null or _birth_date > current_date then
		raise exception 'Tanggal lahir tidak valid' using errcode = '22023';
	end if;
	if _city_id is null or _city_id not in (
		'Kota Makassar', 'Kota Parepare', 'Kota Palopo', 'Kab. Bantaeng',
		'Kab. Barru', 'Kab. Bone', 'Kab. Bulukumba', 'Kab. Enrekang',
		'Kab. Gowa', 'Kab. Jeneponto', 'Kab. Kepulauan Selayar', 'Kab. Luwu',
		'Kab. Luwu Timur', 'Kab. Luwu Utara', 'Kab. Maros',
		'Kab. Pangkajene dan Kepulauan', 'Kab. Pinrang',
		'Kab. Sidenreng Rappang', 'Kab. Sinjai', 'Kab. Soppeng',
		'Kab. Takalar', 'Kab. Tana Toraja', 'Kab. Toraja Utara', 'Kab. Wajo'
	) then
		raise exception 'Kabupaten/kota tidak valid' using errcode = '22023';
	end if;
	if _document_file_path is null or _document_file_path !~ (
		'^' || v_user_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-document[.](jpg|png|pdf)$'
	) then
		raise exception 'Path dokumen tidak valid' using errcode = '22023';
	end if;
	if _selfie_file_path is not null and _selfie_file_path !~ (
		'^' || v_user_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-selfie[.](jpg|png)$'
	) then
		raise exception 'Path swafoto tidak valid' using errcode = '22023';
	end if;

	perform 1 from public.profiles where id = v_user_id for update;
	if not found then
		raise exception 'Profil pengguna tidak ditemukan' using errcode = '22023';
	end if;

	select id, status into v_existing_id, v_existing_status
	from public.identity_verifications
	where user_id = v_user_id and status in ('pending', 'under_review', 'verified')
	order by created_at desc
	limit 1
	for update;

	if found then
		raise exception 'Pengajuan identitas masih aktif' using errcode = '23505';
	end if;

	select id, status into v_existing_id, v_existing_status
	from public.identity_verifications
	where user_id = v_user_id and status = 'rejected'
	order by created_at desc
	limit 1
	for update;

	if found then
		v_verification_id := v_existing_id;
		v_action := 'STATUS_CHANGE';

		update public.identity_verifications
		set document_type = _document_type,
				document_number_hash = _document_number_hash,
				document_file_path = _document_file_path,
				selfie_file_path = _selfie_file_path,
				full_name = btrim(_full_name),
				birth_date = _birth_date,
				city_id = _city_id,
				status = 'under_review',
				rejection_reason = null,
				verified_by = null,
				verified_at = null
		where id = v_verification_id;
	else
		v_action := 'INSERT';

		insert into public.identity_verifications (
			user_id,
			document_type,
			document_number_hash,
			document_file_path,
			selfie_file_path,
			full_name,
			birth_date,
			city_id,
			status
		) values (
			v_user_id,
			_document_type,
			_document_number_hash,
			_document_file_path,
			_selfie_file_path,
			btrim(_full_name),
			_birth_date,
			_city_id,
			'under_review'
		) returning id into v_verification_id;
	end if;

	insert into public.governance_approvals (
		entity_type, entity_id, requester_id, target_scope, scope_city_id, status
	) values (
		'identity_verification', v_verification_id, v_user_id, 'platform', _city_id, 'pending'
	);

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'identity_verifications',
		v_verification_id,
		v_action,
		case when v_action = 'STATUS_CHANGE' then jsonb_build_object('status', v_existing_status) else null end,
		jsonb_build_object('status', 'under_review', 'document_type', _document_type, 'city_id', _city_id),
		v_user_id
	);

	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	select
		'governance_approvals',
		ga.id,
		'INSERT',
		jsonb_build_object('entity_type', ga.entity_type, 'target_scope', ga.target_scope, 'status', ga.status),
		v_user_id
	from public.governance_approvals ga
	where ga.entity_id = v_verification_id
		and ga.entity_type = 'identity_verification'
		and ga.requester_id = v_user_id
	order by ga.created_at desc
	limit 1;

	return v_verification_id;
end;
$$;

revoke all on function public.submit_identity_verification(text, text, text, text, text, date, text)
from public, anon, service_role, authenticated;
grant execute on function public.submit_identity_verification(text, text, text, text, text, date, text)
to authenticated;
