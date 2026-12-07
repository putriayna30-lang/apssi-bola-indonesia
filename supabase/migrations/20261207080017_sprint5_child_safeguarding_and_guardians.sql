create table if not exists public.consents (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null references public.profiles(id) on delete cascade,
	given_by uuid not null references public.profiles(id) on delete restrict,
	consent_type text not null check (consent_type in (
		'child_safeguarding_guardian_consent', 'data_processing', 'media_release', 'medical_consent'
	)),
	status text not null default 'granted' check (status in ('granted', 'revoked', 'expired')),
	relationship text not null check (relationship in ('self', 'parent', 'legal_guardian', 'other')),
	terms_version text not null default 'v1.0',
	consent_metadata jsonb not null default '{}'::jsonb,
	ip_address text,
	user_agent text,
	granted_at timestamptz not null default now(),
	revoked_at timestamptz,
	created_at timestamptz not null default now()
);

create index if not exists idx_consents_user_id on public.consents(user_id);
create index if not exists idx_consents_given_by on public.consents(given_by);
create index if not exists idx_consents_type_status on public.consents(user_id, consent_type, status);
alter table public.consents enable row level security;
grant select on public.consents to authenticated;

create policy consents_select_policy on public.consents
for select to authenticated
using (
	user_id = (select auth.uid())
	or given_by = (select auth.uid())
	or exists (
		select 1 from public.identity_verifications iv
		where iv.user_id = consents.user_id
			and public.can_access_identity_verification(iv.id)
	)
);

create table if not exists public.player_guardians (
	id uuid primary key default gen_random_uuid(),
	player_id uuid not null references public.profiles(id) on delete cascade,
	guardian_user_id uuid references public.profiles(id) on delete set null,
	full_name text not null check (length(btrim(full_name)) >= 2 and length(btrim(full_name)) <= 100),
	relationship text not null check (relationship in ('father', 'mother', 'legal_guardian')),
	phone text not null check (phone ~ '^\+?[0-9]{9,15}$'),
	email text,
	guardian_id_number_hash text check (guardian_id_number_hash is null or guardian_id_number_hash ~ '^[0-9a-f]{64}$'),
	family_card_file_path text,
	is_primary boolean not null default true,
	verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
	verified_at timestamptz,
	verified_by uuid references public.profiles(id),
	notes text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (family_card_file_path is null or split_part(family_card_file_path, '/', 1) = player_id::text)
);

create unique index if not exists player_guardians_one_primary_per_player_idx
	on public.player_guardians(player_id) where is_primary;
create index if not exists idx_player_guardians_player_id on public.player_guardians(player_id);
create index if not exists idx_player_guardians_guardian_user on public.player_guardians(guardian_user_id);
alter table public.player_guardians enable row level security;
grant select on public.player_guardians to authenticated;

create policy player_guardians_select_policy on public.player_guardians
for select to authenticated
using (
	player_id = (select auth.uid())
	or guardian_user_id = (select auth.uid())
	or exists (
		select 1 from public.identity_verifications iv
		where iv.user_id = player_guardians.player_id
			and public.can_access_identity_verification(iv.id)
	)
);

create trigger player_guardians_set_updated_at
before update on public.player_guardians
for each row execute function public.set_updated_at();

create or replace function public.can_access_identity_document(_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
	v_verification_id uuid;
	v_player_id uuid;
	v_guardian_user_id uuid;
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
	if found then
		return public.can_access_identity_verification(v_verification_id);
	end if;

	select pg.player_id, pg.guardian_user_id
	into v_player_id, v_guardian_user_id
	from public.player_guardians pg
	where pg.family_card_file_path = _object_name
	limit 1;
	if not found then
		return false;
	end if;
	if v_player_id = (select auth.uid()) or v_guardian_user_id = (select auth.uid()) then
		return true;
	end if;

	return exists (
		select 1 from public.identity_verifications iv
		where iv.user_id = v_player_id
			and public.can_access_identity_verification(iv.id)
	);
end;
$$;
revoke all on function public.can_access_identity_document(text) from public, anon;
grant execute on function public.can_access_identity_document(text) to authenticated;

create or replace function public.submit_identity_verification_safeguarded(
	_document_type text,
	_document_number_hash text,
	_document_file_path text,
	_selfie_file_path text,
	_full_name text,
	_birth_date date,
	_city_id text,
	_guardian_name text,
	_guardian_relationship text,
	_guardian_phone text,
	_guardian_document_file_path text,
	_guardian_consent_granted boolean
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
	v_age integer;
	v_guardian_id uuid;
	v_consent_id uuid;
	v_request_headers jsonb;
	v_ip_address text;
	v_user_agent text;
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

	v_age := extract(year from age(current_date, _birth_date))::integer;
	if v_age < 18 then
		if _guardian_consent_granted is distinct from true then
			raise exception 'Atlet di bawah 18 tahun wajib menyertakan persetujuan wali sah' using errcode = '22023';
		end if;
		if _document_type not in ('kia', 'akte_kelahiran', 'kartu_keluarga', 'paspor') then
			raise exception 'Pemohon di bawah 18 tahun wajib menggunakan dokumen identitas anak.' using errcode = '22023';
		end if;
		if _guardian_name is null or length(btrim(_guardian_name)) < 2 or length(btrim(_guardian_name)) > 100 then
			raise exception 'Nama orang tua atau wali wajib diisi minimal 2 karakter.' using errcode = '22023';
		end if;
		if _guardian_relationship is null or _guardian_relationship not in ('father', 'mother', 'legal_guardian') then
			raise exception 'Hubungan orang tua atau wali tidak valid.' using errcode = '22023';
		end if;
		if _guardian_phone is null or btrim(_guardian_phone) !~ '^\+?[0-9]{9,15}$' then
			raise exception 'Nomor telepon orang tua atau wali tidak valid.' using errcode = '22023';
		end if;
		if _guardian_document_file_path is null or _guardian_document_file_path !~ (
			'^' || v_user_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-guardian[.](jpg|png|pdf)$'
		) then
			raise exception 'Path dokumen bukti perwalian tidak valid.' using errcode = '22023';
		end if;
	elsif _guardian_name is not null or _guardian_relationship is not null or _guardian_phone is not null
		or _guardian_document_file_path is not null or coalesce(_guardian_consent_granted, false) then
		raise exception 'Data wali hanya dapat dikirim untuk pemohon di bawah 18 tahun.' using errcode = '22023';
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
			user_id, document_type, document_number_hash, document_file_path, selfie_file_path,
			full_name, birth_date, city_id, status
		) values (
			v_user_id, _document_type, _document_number_hash, _document_file_path, _selfie_file_path,
			btrim(_full_name), _birth_date, _city_id, 'under_review'
		) returning id into v_verification_id;
	end if;

	if v_age < 18 then
		insert into public.player_guardians (
			player_id, full_name, relationship, phone, family_card_file_path, is_primary
		) values (
			v_user_id, btrim(_guardian_name), _guardian_relationship, btrim(_guardian_phone), _guardian_document_file_path, true
		)
		on conflict (player_id) where is_primary
		do update set
			full_name = excluded.full_name,
			relationship = excluded.relationship,
			phone = excluded.phone,
			family_card_file_path = excluded.family_card_file_path,
			verification_status = 'pending',
			verified_at = null,
			verified_by = null,
			notes = null
		returning id into v_guardian_id;

		v_request_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
		v_ip_address := coalesce(v_request_headers ->> 'x-real-ip', split_part(v_request_headers ->> 'x-forwarded-for', ',', 1));
		v_user_agent := v_request_headers ->> 'user-agent';
		insert into public.consents (
			user_id, given_by, consent_type, relationship, terms_version, consent_metadata, ip_address, user_agent
		) values (
			v_user_id, v_user_id, 'child_safeguarding_guardian_consent',
			case when _guardian_relationship in ('father', 'mother') then 'parent' else 'legal_guardian' end, 'v1.0',
			jsonb_build_object(
				'guardian_name', btrim(_guardian_name),
				'guardian_phone', btrim(_guardian_phone),
				'relationship', _guardian_relationship,
				'terms_version', 'v1.0',
				'terms', 'APSSI-BolaID Child Protection & Privacy Policy v1.0',
				'consent_clause', 'Saya selaku Orang Tua / Wali Sah dari atlet menyatakan bahwa data yang diunggah adalah benar, dan memberikan persetujuan kepada PSSI / APSSI untuk memproses data identitas demi kepentingan penerbitan Football ID, verifikasi kompetisi resmi, serta perlindungan hak atlet sesuai ketentuan UU Perlindungan Anak dan regulasi olahraga yang berlaku.',
				'data_access_summary', 'Data identitas anak hanya diakses untuk verifikasi, penerbitan Football ID, kompetisi resmi, dan perlindungan atlet oleh petugas berwenang.'
			),
			v_ip_address, v_user_agent
		) returning id into v_consent_id;
	else
		v_request_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
		v_ip_address := coalesce(v_request_headers ->> 'x-real-ip', split_part(v_request_headers ->> 'x-forwarded-for', ',', 1));
		v_user_agent := v_request_headers ->> 'user-agent';
		insert into public.consents (
			user_id, given_by, consent_type, relationship, terms_version, consent_metadata, ip_address, user_agent
		) values (
			v_user_id, v_user_id, 'data_processing', 'self', 'v1.0',
			jsonb_build_object(
				'terms', 'APSSI-BolaID Data Processing Policy v1.0',
				'data_access_summary', 'Data identitas diproses untuk verifikasi dan penerbitan Football ID oleh petugas berwenang.'
			),
			v_ip_address, v_user_agent
		) returning id into v_consent_id;
	end if;

	insert into public.governance_approvals (
		entity_type, entity_id, requester_id, target_scope, scope_city_id, status
	) values (
		'identity_verification', v_verification_id, v_user_id, 'platform', _city_id, 'pending'
	);

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'identity_verifications', v_verification_id, v_action,
		case when v_action = 'STATUS_CHANGE' then jsonb_build_object('status', v_existing_status) else null end,
		jsonb_build_object('status', 'under_review', 'document_type', _document_type, 'city_id', _city_id,
			'age_at_submission', v_age, 'guardian_id', v_guardian_id, 'consent_id', v_consent_id),
		v_user_id
	);
	insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
	select 'governance_approvals', ga.id, 'INSERT',
		jsonb_build_object('entity_type', ga.entity_type, 'target_scope', ga.target_scope, 'status', ga.status), v_user_id
	from public.governance_approvals ga
	where ga.entity_id = v_verification_id and ga.entity_type = 'identity_verification'
		and ga.requester_id = v_user_id
	order by ga.created_at desc
	limit 1;

	return v_verification_id;
end;
$$;
revoke all on function public.submit_identity_verification_safeguarded(text, text, text, text, text, date, text, text, text, text, text, boolean)
from public, anon, service_role, authenticated;
grant execute on function public.submit_identity_verification_safeguarded(text, text, text, text, text, date, text, text, text, text, text, boolean)
to authenticated;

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
begin
	return public.submit_identity_verification_safeguarded(
		_document_type, _document_number_hash, _document_file_path, _selfie_file_path,
		_full_name, _birth_date, _city_id, null, null, null, null, false
	);
end;
$$;
revoke all on function public.submit_identity_verification(text, text, text, text, text, date, text)
from public, anon, service_role, authenticated;
grant execute on function public.submit_identity_verification(text, text, text, text, text, date, text)
to authenticated;