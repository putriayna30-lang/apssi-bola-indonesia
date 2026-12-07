create table public.data_access_logs (
	id uuid primary key default gen_random_uuid(),
	accessor_user_id uuid not null references public.profiles(id) on delete cascade,
	target_user_id uuid not null references public.profiles(id) on delete cascade,
	access_type text not null check (access_type in ('view_identity_document', 'view_guardian_document', 'export_card_pdf', 'investigate_duplicate', 'audit_review')),
	resource_path text,
	access_reason text not null check (char_length(access_reason) >= 3),
	ip_address text,
	user_agent text,
	metadata jsonb not null default '{}'::jsonb,
	accessed_at timestamptz not null default now()
);
create index data_access_logs_target_idx on public.data_access_logs(target_user_id, accessed_at desc);
create index data_access_logs_accessor_idx on public.data_access_logs(accessor_user_id, accessed_at desc);

alter table public.data_access_logs enable row level security;
revoke all on public.data_access_logs from anon;
revoke insert, update, delete on public.data_access_logs from authenticated;
grant select on public.data_access_logs to authenticated;

create policy "data access logs transparency and authorized read" on public.data_access_logs
for select to authenticated
using (
	target_user_id = (select auth.uid())
	or accessor_user_id = (select auth.uid())
	or public.has_role((select auth.uid()), 'auditor_readonly'::public.app_role)
	or public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role)
	or public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
);

create or replace function public.log_sensitive_data_access(
	_target_user_id uuid,
	_access_type text,
	_resource_path text,
	_access_reason text,
	_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_metadata jsonb := coalesce(_metadata, '{}'::jsonb);
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _target_user_id is null then
		raise exception 'Target user wajib diisi.' using errcode = '22023';
	end if;
	if _access_type not in ('view_identity_document', 'view_guardian_document', 'export_card_pdf', 'investigate_duplicate', 'audit_review') then
		raise exception 'Jenis akses data tidak valid.' using errcode = '22023';
	end if;
	if char_length(btrim(coalesce(_access_reason, ''))) < 3 then
		raise exception 'Alasan akses wajib diisi minimal 3 karakter.' using errcode = '22023';
	end if;

	insert into public.data_access_logs (
		accessor_user_id, target_user_id, access_type, resource_path,
		access_reason, ip_address, user_agent, metadata
	)
	values (
		v_actor, _target_user_id, _access_type, _resource_path,
		btrim(_access_reason), null, null,
		v_metadata
	);
end;
$$;
revoke all on function public.log_sensitive_data_access(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.log_sensitive_data_access(uuid, text, text, text, jsonb) to authenticated;

create table public.name_correction_requests (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null references public.profiles(id) on delete cascade,
	current_name text not null,
	requested_name text not null check (char_length(trim(requested_name)) >= 2 and char_length(requested_name) <= 100),
	reason text not null check (char_length(trim(reason)) >= 10),
	legal_document_file_path text not null,
	status text not null default 'pending' check (status in ('pending', 'under_review', 'approved', 'rejected', 'cancelled')),
	reviewed_by uuid references public.profiles(id),
	reviewer_role text,
	reviewer_notes text,
	rejection_reason text,
	reviewed_at timestamptz,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create unique index idx_unique_active_name_correction
on public.name_correction_requests(user_id)
where status in ('pending', 'under_review');
create index name_correction_requests_status_idx on public.name_correction_requests(status, created_at);

alter table public.name_correction_requests enable row level security;
revoke all on public.name_correction_requests from anon;
grant select, insert, update on public.name_correction_requests to authenticated;

create policy "name correction owner read" on public.name_correction_requests
for select to authenticated
using (user_id = (select auth.uid()));
create policy "name correction authorized admin read" on public.name_correction_requests
for select to authenticated
using (
	public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role)
	or public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role)
	or public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
	or public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role)
);
create policy "name correction owner insert" on public.name_correction_requests
for insert to authenticated
with check (user_id = (select auth.uid()));
create policy "name correction owner cancel" on public.name_correction_requests
for update to authenticated
using (user_id = (select auth.uid()) and status in ('pending', 'under_review'))
with check (user_id = (select auth.uid()) and status = 'cancelled');

alter table public.audit_logs drop constraint if exists audit_logs_action_check;
alter table public.audit_logs add constraint audit_logs_action_check check (
	action in (
		'INSERT','UPDATE','DELETE','STATUS_CHANGE','NAME_CORRECTION_REQUESTED',
		'NAME_CORRECTION_APPROVED','NAME_CORRECTION_REJECTED','NAME_CORRECTION_CANCELLED'
	)
);

create or replace function public.submit_name_correction_request(
	_requested_name text,
	_reason text,
	_legal_document_path text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_profile public.profiles%rowtype;
	v_request_id uuid;
	v_name text := btrim(coalesce(_requested_name, ''));
	v_reason text := btrim(coalesce(_reason, ''));
	v_path text := btrim(coalesce(_legal_document_path, ''));
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if char_length(v_name) < 2 or char_length(v_name) > 100 then
		raise exception 'Nama baru harus 2 sampai 100 karakter.' using errcode = '22023';
	end if;
	if char_length(v_reason) < 10 then
		raise exception 'Alasan hukum wajib diisi minimal 10 karakter.' using errcode = '22023';
	end if;
	if v_path = '' then
		raise exception 'Berkas bukti hukum wajib dilampirkan.' using errcode = '22023';
	end if;
	if not v_path like ('legal-corrections/' || v_actor::text || '/%') then
		raise exception 'Berkas bukti hukum harus berada pada folder akun pemohon.' using errcode = '42501';
	end if;

	select * into v_profile from public.profiles where id = v_actor for update;
	if not found then
		raise exception 'Profil tidak ditemukan.' using errcode = '22023';
	end if;
	if v_profile.full_name is not distinct from v_name then
		raise exception 'Nama baru tidak boleh sama dengan nama saat ini.' using errcode = '22023';
	end if;

	insert into public.name_correction_requests (
		user_id, current_name, requested_name, reason, legal_document_file_path
	)
	values (v_actor, v_profile.full_name, v_name, v_reason, v_path)
	returning id into v_request_id;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'name_correction_requests', v_request_id, 'NAME_CORRECTION_REQUESTED',
		jsonb_build_object('full_name', v_profile.full_name),
		jsonb_build_object('requested_name', v_name, 'reason', v_reason, 'document_path', v_path),
		v_actor
	);
	return v_request_id;
end;
$$;
revoke all on function public.submit_name_correction_request(text, text, text) from public, anon;
grant execute on function public.submit_name_correction_request(text, text, text) to authenticated;

create or replace function public.review_name_correction_request(
	_request_id uuid,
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
	v_request public.name_correction_requests%rowtype;
	v_profile public.profiles%rowtype;
	v_role text;
	v_decision text := btrim(coalesce(_decision, ''));
	v_rejection text := btrim(coalesce(_rejection_reason, ''));
	v_is_authorized boolean;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if v_decision not in ('approved', 'rejected') then
		raise exception 'Keputusan koreksi nama tidak valid.' using errcode = '22023';
	end if;

	v_is_authorized :=
		public.has_role(v_actor, 'platform_super_admin'::public.app_role)
		or public.has_role(v_actor, 'pssi_provincial_admin'::public.app_role)
		or public.has_role(v_actor, 'apssi_provincial_admin'::public.app_role);
	if not v_is_authorized then
		raise exception 'Hanya Admin Provinsi atau Admin Platform yang dapat memproses koreksi nama.' using errcode = '42501';
	end if;

	select * into v_request
	from public.name_correction_requests
	where id = _request_id
	for update;
	if not found then
		raise exception 'Permohonan koreksi nama tidak ditemukan.' using errcode = '22023';
	end if;
	if v_request.status not in ('pending', 'under_review') then
		raise exception 'Permohonan koreksi nama sudah diproses.' using errcode = '22023';
	end if;

	select * into v_profile from public.profiles where id = v_request.user_id for update;
	if public.has_role(v_actor, 'platform_super_admin'::public.app_role) then v_role := 'platform_super_admin';
	elsif public.has_role(v_actor, 'pssi_provincial_admin'::public.app_role) then v_role := 'pssi_provincial_admin';
	else v_role := 'apssi_provincial_admin';
	end if;

	if v_decision = 'approved' then
		perform set_config('bola_id.allow_name_correction', 'true', true);
		update public.profiles
		set full_name = v_request.requested_name, updated_at = now()
		where id = v_request.user_id;
		update public.name_correction_requests
		set status = 'approved', reviewed_by = v_actor, reviewer_role = v_role,
			reviewer_notes = nullif(btrim(coalesce(_notes, '')), ''), reviewed_at = now(), updated_at = now()
		where id = v_request.id;
		insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
		values (
			'name_correction_requests', v_request.id, 'NAME_CORRECTION_APPROVED',
			jsonb_build_object('full_name', v_request.current_name),
			jsonb_build_object('full_name', v_request.requested_name, 'reviewer_role', v_role, 'notes', nullif(btrim(coalesce(_notes, '')), '')),
			v_actor
		);
	else
		if char_length(v_rejection) < 10 then
			raise exception 'Alasan penolakan koreksi nama wajib minimal 10 karakter.' using errcode = '22023';
		end if;
		update public.name_correction_requests
		set status = 'rejected', reviewed_by = v_actor, reviewer_role = v_role,
			reviewer_notes = nullif(btrim(coalesce(_notes, '')), ''), rejection_reason = v_rejection,
			reviewed_at = now(), updated_at = now()
		where id = v_request.id;
		insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
		values (
			'name_correction_requests', v_request.id, 'NAME_CORRECTION_REJECTED',
			jsonb_build_object('full_name', v_request.current_name),
			jsonb_build_object('requested_name', v_request.requested_name, 'rejection_reason', v_rejection),
			v_actor
		);
	end if;
end;
$$;
revoke all on function public.review_name_correction_request(uuid, text, text, text) from public, anon;
grant execute on function public.review_name_correction_request(uuid, text, text, text) to authenticated;

create or replace function public.prevent_verified_profile_name_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
	if new.full_name is distinct from old.full_name
		and coalesce(nullif(current_setting('bola_id.allow_name_correction', true), ''), 'false') <> 'true'
		and old.id = (select auth.uid())
		and not public.has_role(old.id, 'platform_super_admin'::public.app_role)
		and (
			exists (select 1 from public.identity_verifications iv where iv.user_id = old.id and iv.status = 'verified')
			or exists (select 1 from public.football_ids fi where fi.user_id = old.id and fi.status = 'active')
		) then
		raise exception 'Nama profil telah diverifikasi dan dikunci sesuai dokumen resmi. Perubahan nama hanya dapat diajukan melalui prosedur koreksi administrasi.'
			using errcode = '42501';
	end if;
	return new;
end;
$$;
revoke all on function public.prevent_verified_profile_name_change() from public, anon, authenticated;
