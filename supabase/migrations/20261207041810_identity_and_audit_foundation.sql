create table public.audit_logs (
	id uuid primary key default gen_random_uuid(),
	table_name text not null,
	record_id uuid not null,
	action text not null check (action in ('INSERT', 'UPDATE', 'DELETE', 'STATUS_CHANGE')),
	old_data jsonb,
	new_data jsonb,
	changed_by uuid references auth.users(id) on delete set null,
	ip_address text,
	user_agent text,
	created_at timestamptz not null default now()
);
create index audit_logs_record_id_idx on public.audit_logs (record_id);
create index audit_logs_changed_by_idx on public.audit_logs (changed_by);
revoke all on public.audit_logs from anon, authenticated, service_role;
grant select on public.audit_logs to authenticated;
alter table public.audit_logs enable row level security;
create policy "audit logs authorized read" on public.audit_logs
for select to authenticated
using (
	record_id = (select auth.uid())
	or (select public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'auditor_readonly'::public.app_role))
	or (select public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role))
);

create table public.identity_verifications (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null references public.profiles(id) on delete cascade,
	document_type text not null check (document_type in ('ktp', 'kia', 'kartu_keluarga', 'akte_kelahiran', 'paspor')),
	document_number_hash text,
	document_file_path text not null,
	selfie_file_path text,
	full_name text not null,
	birth_date date not null,
	city_id text not null,
	status text not null default 'pending' check (status in ('pending', 'under_review', 'verified', 'rejected')),
	rejection_reason text,
	verified_by uuid references auth.users(id) on delete set null,
	verified_at timestamptz,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (split_part(document_file_path, '/', 1) = user_id::text),
	check (selfie_file_path is null or split_part(selfie_file_path, '/', 1) = user_id::text)
);
create index identity_verifications_user_id_idx on public.identity_verifications (user_id);
create index identity_verifications_verified_by_idx on public.identity_verifications (verified_by);
create index identity_verifications_status_idx on public.identity_verifications (status);
revoke all on public.identity_verifications from anon, authenticated;
grant select, insert, update on public.identity_verifications to authenticated;
alter table public.identity_verifications enable row level security;
create policy "identity verification owner or admin read" on public.identity_verifications
for select to authenticated
using (
	user_id = (select auth.uid())
	or (select public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role))
);
create policy "identity verification owner insert" on public.identity_verifications
for insert to authenticated
with check (
	user_id = (select auth.uid())
	and status = 'pending'
	and verified_by is null
	and verified_at is null
);
create policy "identity verification owner revision" on public.identity_verifications
for update to authenticated
using (
	user_id = (select auth.uid())
	and status in ('pending', 'rejected')
)
with check (
	user_id = (select auth.uid())
	and status in ('pending', 'rejected')
);
create policy "identity verification admin update" on public.identity_verifications
for update to authenticated
using (
	(select public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role))
)
with check (
	(select public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role))
	or (select public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role))
);

create table public.governance_approvals (
	id uuid primary key default gen_random_uuid(),
	entity_type text not null check (entity_type in ('football_id', 'identity_verification', 'organization_membership')),
	entity_id uuid not null,
	requester_id uuid not null references public.profiles(id) on delete cascade,
	target_scope text not null check (target_scope in ('pssi_provincial', 'pssi_regional', 'apssi_provincial', 'apssi_regional', 'platform')),
	scope_city_id text,
	status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'more_info_needed')),
	reviewed_by uuid references auth.users(id) on delete set null,
	notes text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create index governance_approvals_requester_id_idx on public.governance_approvals (requester_id);
create index governance_approvals_reviewed_by_idx on public.governance_approvals (reviewed_by);
create index governance_approvals_entity_idx on public.governance_approvals (entity_type, entity_id);
create index governance_approvals_scope_status_idx on public.governance_approvals (target_scope, status);
revoke all on public.governance_approvals from anon, authenticated;
grant select, insert, update on public.governance_approvals to authenticated;
alter table public.governance_approvals enable row level security;
create policy "governance approval requester or scoped admin read" on public.governance_approvals
for select to authenticated
using (
	requester_id = (select auth.uid())
	or case target_scope
		when 'pssi_provincial' then (select public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role))
		when 'pssi_regional' then (select public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role))
		when 'apssi_provincial' then (select public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role))
		when 'apssi_regional' then (select public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role))
		when 'platform' then
			(select public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role))
			or (select public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role))
		else false
	end
);
create policy "governance approval requester insert" on public.governance_approvals
for insert to authenticated
with check (
	requester_id = (select auth.uid())
	and status = 'pending'
	and reviewed_by is null
);
create policy "governance approval scoped admin update" on public.governance_approvals
for update to authenticated
using (
	case target_scope
		when 'pssi_provincial' then (select public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role))
		when 'pssi_regional' then (select public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role))
		when 'apssi_provincial' then (select public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role))
		when 'apssi_regional' then (select public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role))
		when 'platform' then
			(select public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role))
			or (select public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role))
		else false
	end
)
with check (
	case target_scope
		when 'pssi_provincial' then (select public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role))
		when 'pssi_regional' then (select public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role))
		when 'apssi_provincial' then (select public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role))
		when 'apssi_regional' then (select public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role))
		when 'platform' then
			(select public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role))
			or (select public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role))
		else false
	end
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
	new.updated_at := now();
	return new;
end;
$$;
create trigger identity_verifications_set_updated_at
before update on public.identity_verifications
for each row execute function public.set_updated_at();
create trigger governance_approvals_set_updated_at
before update on public.governance_approvals
for each row execute function public.set_updated_at();

create or replace function public.log_football_id_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'football_ids',
		new.id,
		'STATUS_CHANGE',
		jsonb_build_object('status', old.status),
		jsonb_build_object('status', new.status),
		(select auth.uid())
	);
	return new;
end;
$$;
revoke all on function public.log_football_id_status_change() from public, anon, authenticated;
create trigger football_ids_log_status_change
after update of status on public.football_ids
for each row
when (old.status is distinct from new.status)
execute function public.log_football_id_status_change();

create or replace function public.approve_football_id_activation(_approval_id uuid, _notes text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_approval public.governance_approvals%rowtype;
	v_football_id public.football_ids%rowtype;
	v_authorized boolean;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;

	select * into v_approval
	from public.governance_approvals
	where id = _approval_id
	for update;

	if not found or v_approval.status <> 'pending' or v_approval.entity_type <> 'football_id' then
		raise exception 'Pending football ID approval not found' using errcode = '22023';
	end if;

	v_authorized := case v_approval.target_scope
		when 'pssi_provincial' then public.has_role(v_actor, 'pssi_provincial_admin'::public.app_role)
		when 'pssi_regional' then public.has_role(v_actor, 'pssi_regional_admin'::public.app_role)
		when 'apssi_provincial' then public.has_role(v_actor, 'apssi_provincial_admin'::public.app_role)
		when 'apssi_regional' then public.has_role(v_actor, 'apssi_regional_admin'::public.app_role)
		when 'platform' then
			public.has_role(v_actor, 'platform_super_admin'::public.app_role)
			or public.has_role(v_actor, 'platform_security_admin'::public.app_role)
		else false
	end;

	if not v_authorized then
		raise exception 'Not authorized for this approval scope' using errcode = '42501';
	end if;

	select * into v_football_id
	from public.football_ids
	where id = v_approval.entity_id
	for update;

	if not found or v_football_id.status <> 'pending' then
		raise exception 'Football ID is not pending activation' using errcode = '22023';
	end if;

	if v_approval.requester_id <> v_football_id.user_id then
		raise exception 'Approval requester does not own this football ID' using errcode = '42501';
	end if;

	update public.governance_approvals
	set status = 'approved', reviewed_by = v_actor, notes = coalesce(_notes, notes)
	where id = v_approval.id;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'governance_approvals',
		v_approval.id,
		'STATUS_CHANGE',
		jsonb_build_object('status', v_approval.status),
		jsonb_build_object('status', 'approved', 'reviewed_by', v_actor, 'notes', _notes),
		v_actor
	);

	update public.football_ids
	set status = 'active'::public.football_id_status,
			issued_at = coalesce(issued_at, now())
	where id = v_football_id.id;
end;
$$;
revoke all on function public.approve_football_id_activation(uuid, text) from public, anon;
grant execute on function public.approve_football_id_activation(uuid, text) to authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
	'identity-documents',
	'identity-documents',
	false,
	5242880,
	array['image/jpeg', 'image/png', 'application/pdf']::text[]
)
on conflict (id) do update
set public = excluded.public,
		file_size_limit = excluded.file_size_limit,
		allowed_mime_types = excluded.allowed_mime_types;

create policy "identity documents owner read" on storage.objects
for select to authenticated
using (
	bucket_id = 'identity-documents'
	and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "identity documents admin read" on storage.objects
for select to authenticated
using (
	bucket_id = 'identity-documents'
	and (
		(select public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role))
		or (select public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role))
		or (select public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role))
		or (select public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role))
		or (select public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role))
		or (select public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role))
	)
);
create policy "identity documents owner upload" on storage.objects
for insert to authenticated
with check (
	bucket_id = 'identity-documents'
	and (storage.foldername(name))[1] = (select auth.uid())::text
);
