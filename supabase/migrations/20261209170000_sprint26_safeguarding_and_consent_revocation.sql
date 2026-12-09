-- Migration: Sprint 26 Safeguarding Reports and Consent Revocation

alter table public.audit_logs drop constraint if exists audit_logs_action_check;
alter table public.audit_logs add constraint audit_logs_action_check check (
  action in (
    'INSERT','UPDATE','DELETE','STATUS_CHANGE',
    'NAME_CORRECTION_REQUESTED','NAME_CORRECTION_APPROVED','NAME_CORRECTION_REJECTED','NAME_CORRECTION_CANCELLED',
    'PHONE_VERIFIED','USER_PERSONA_SELECTED',
    'CONSENT_REVOKED','SAFEGUARDING_SUBMITTED','SAFEGUARDING_STATUS_CHANGED'
  )
);

alter table public.data_access_logs drop constraint if exists data_access_logs_access_type_check;
alter table public.data_access_logs add constraint data_access_logs_access_type_check check (
  access_type in (
    'view_identity_document','view_guardian_document','export_card_pdf','investigate_duplicate',
    'audit_review','club_registration_review','WRITE','revoke_consent','view_safeguarding_report','submit_safeguarding_report'
  )
);

create table if not exists public.safeguarding_reports (
  id uuid primary key default gen_random_uuid(),
  report_number text not null unique,
  reporter_user_id uuid references public.profiles(id) on delete set null,
  is_anonymous boolean not null default false,
  reporter_contact_info text,
  incident_category text not null check (
    incident_category in ('physical_abuse', 'emotional_abuse', 'sexual_harassment', 'bullying', 'age_fraud', 'neglect', 'exploitation', 'other')
  ),
  incident_date date,
  incident_location text,
  reported_person_name text not null,
  reported_person_role text not null check (
    reported_person_role in ('coach', 'official', 'player', 'parent', 'referee', 'organizer', 'other')
  ),
  organization_id uuid references public.organizations(id) on delete set null,
  victim_approx_age int check (victim_approx_age is null or (victim_approx_age between 4 and 25)),
  description text not null,
  urgency text not null default 'medium' check (urgency in ('low', 'medium', 'high', 'critical')),
  status text not null default 'submitted' check (status in ('submitted', 'under_investigation', 'action_taken', 'resolved', 'dismissed')),
  assigned_officer_user_id uuid references public.profiles(id) on delete set null,
  resolution_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_safeguarding_reports_reporter
  on public.safeguarding_reports(reporter_user_id) where not is_anonymous;
create index if not exists idx_safeguarding_reports_status
  on public.safeguarding_reports(status);
create index if not exists idx_safeguarding_reports_category
  on public.safeguarding_reports(incident_category);

alter table public.safeguarding_reports enable row level security;
revoke all on public.safeguarding_reports from public, anon, authenticated;
grant select on public.safeguarding_reports to authenticated;

drop policy if exists safeguarding_reports_select_policy on public.safeguarding_reports;
create policy safeguarding_reports_select_policy on public.safeguarding_reports
for select to authenticated
using (
  (not is_anonymous and reporter_user_id = (select auth.uid()))
  or (select public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role))
  -- The existing platform_security_admin role is the current safeguarding-officer role.
  or (select public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role))
);

create or replace function public.revoke_consent(
  _consent_id uuid,
  _reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_consent public.consents%rowtype;
  v_trimmed_reason text := btrim(coalesce(_reason, ''));
  v_revoked_at timestamptz := now();
begin
  if v_caller is null then
    raise exception 'Autentikasi diperlukan.' using errcode = '42501';
  end if;

  if char_length(v_trimmed_reason) < 8 then
    raise exception 'Alasan penarikan persetujuan wajib diisi minimal 8 karakter.' using errcode = '22023';
  end if;

  select * into v_consent
  from public.consents
  where id = _consent_id;

  if not found then
    raise exception 'Data persetujuan tidak ditemukan.' using errcode = 'P0002';
  end if;

  if v_consent.user_id <> v_caller and v_consent.given_by <> v_caller then
    raise exception 'Anda tidak memiliki wewenang untuk mencabut persetujuan ini.' using errcode = '42501';
  end if;

  if v_consent.status <> 'granted' then
    raise exception 'Persetujuan ini sudah berstatus % dan tidak dapat dicabut kembali.', v_consent.status using errcode = '22023';
  end if;

  update public.consents
  set status = 'revoked',
      revoked_at = v_revoked_at,
      consent_metadata = coalesce(consent_metadata, '{}'::jsonb) || jsonb_build_object(
        'revocation_reason', v_trimmed_reason,
        'revoked_by', v_caller,
        'revoked_at', v_revoked_at
      )
  where id = _consent_id;

  if v_consent.consent_type = 'data_processing' then
    update public.football_ids
    set status = 'suspended'
    where user_id = v_consent.user_id and status = 'active';
  end if;

  insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
  values (
    'consents',
    _consent_id,
    'CONSENT_REVOKED',
    jsonb_build_object('status', 'granted', 'consent_type', v_consent.consent_type),
    jsonb_build_object('status', 'revoked', 'reason_recorded', true),
    v_caller
  );

  insert into public.data_access_logs (
    accessor_user_id, target_user_id, access_type, resource_path, access_reason, metadata
  ) values (
    v_caller,
    v_consent.user_id,
    'revoke_consent',
    '/profil#consents',
    'Pencabutan persetujuan UU PDP oleh subjek data/wali',
    jsonb_build_object('consent_id', _consent_id, 'consent_type', v_consent.consent_type)
  );

  return jsonb_build_object(
    'success', true,
    'consent_id', _consent_id,
    'consent_type', v_consent.consent_type,
    'status', 'revoked',
    'revoked_at', v_revoked_at
  );
end;
$$;

revoke all on function public.revoke_consent(uuid, text) from public, anon;
grant execute on function public.revoke_consent(uuid, text) to authenticated;

create or replace function public.submit_safeguarding_report(
  _is_anonymous boolean,
  _reporter_contact_info text,
  _incident_category text,
  _incident_date date,
  _incident_location text,
  _reported_person_name text,
  _reported_person_role text,
  _organization_id uuid,
  _victim_approx_age int,
  _description text,
  _urgency text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_is_anonymous boolean := coalesce(_is_anonymous, false);
  v_report_number text;
  v_new_report_id uuid;
begin
  if v_caller is null then
    raise exception 'Autentikasi diperlukan.' using errcode = '42501';
  end if;

  if char_length(btrim(coalesce(_reported_person_name, ''))) = 0 then
    raise exception 'Nama pihak yang dilaporkan wajib diisi.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(_description, ''))) < 20 then
    raise exception 'Deskripsi kejadian aduan wajib diisi minimal 20 karakter.' using errcode = '22023';
  end if;
  if _incident_category is null or _incident_category not in ('physical_abuse', 'emotional_abuse', 'sexual_harassment', 'bullying', 'age_fraud', 'neglect', 'exploitation', 'other') then
    raise exception 'Kategori insiden tidak sah.' using errcode = '22023';
  end if;
  if _reported_person_role is null or _reported_person_role not in ('coach', 'official', 'player', 'parent', 'referee', 'organizer', 'other') then
    raise exception 'Peran pihak yang dilaporkan tidak sah.' using errcode = '22023';
  end if;
  if _urgency is null or _urgency not in ('low', 'medium', 'high', 'critical') then
    raise exception 'Tingkat urgensi aduan tidak sah.' using errcode = '22023';
  end if;
  if _victim_approx_age is not null and _victim_approx_age not between 4 and 25 then
    raise exception 'Perkiraan usia korban harus antara 4 hingga 25 tahun.' using errcode = '22023';
  end if;

  v_report_number := 'SAFEGUARD/' || to_char(now(), 'YYYYMM') || '/' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into public.safeguarding_reports (
    report_number, reporter_user_id, is_anonymous, reporter_contact_info,
    incident_category, incident_date, incident_location, reported_person_name,
    reported_person_role, organization_id, victim_approx_age, description, urgency, status
  ) values (
    v_report_number,
    case when v_is_anonymous then null else v_caller end,
    v_is_anonymous,
    nullif(btrim(_reporter_contact_info), ''),
    _incident_category,
    _incident_date,
    nullif(btrim(_incident_location), ''),
    btrim(_reported_person_name),
    _reported_person_role,
    _organization_id,
    _victim_approx_age,
    btrim(_description),
    _urgency,
    'submitted'
  ) returning id into v_new_report_id;

  insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
  values (
    'safeguarding_reports',
    v_new_report_id,
    'SAFEGUARDING_SUBMITTED',
    jsonb_build_object('report_number', v_report_number, 'is_anonymous', v_is_anonymous, 'incident_category', _incident_category, 'urgency', _urgency),
    case when v_is_anonymous then null else v_caller end
  );

  if not v_is_anonymous then
    insert into public.data_access_logs (
      accessor_user_id, target_user_id, access_type, resource_path, access_reason, metadata
    ) values (
      v_caller,
      v_caller,
      'submit_safeguarding_report',
      '/profil#safeguarding',
      'Pengiriman laporan aduan safeguarding perlindungan anak',
      jsonb_build_object('report_number', v_report_number)
    );
  end if;

  return jsonb_build_object(
    'success', true,
    'report_id', v_new_report_id,
    'report_number', v_report_number,
    'status', 'submitted'
  );
end;
$$;

revoke all on function public.submit_safeguarding_report(boolean, text, text, date, text, text, text, uuid, int, text, text) from public, anon;
grant execute on function public.submit_safeguarding_report(boolean, text, text, date, text, text, text, uuid, int, text, text) to authenticated;

create or replace function public.get_my_safeguarding_reports()
returns table (
  id uuid,
  report_number text,
  incident_category text,
  incident_date date,
  reported_person_name text,
  reported_person_role text,
  urgency text,
  status text,
  created_at timestamptz,
  resolution_notes text
)
language sql
security definer
set search_path = public
as $$
  select sr.id, sr.report_number, sr.incident_category, sr.incident_date,
         sr.reported_person_name, sr.reported_person_role, sr.urgency,
         sr.status, sr.created_at, sr.resolution_notes
  from public.safeguarding_reports sr
  where not sr.is_anonymous
    and sr.reporter_user_id = (select auth.uid())
  order by sr.created_at desc;
$$;

revoke all on function public.get_my_safeguarding_reports() from public, anon;
grant execute on function public.get_my_safeguarding_reports() to authenticated;
notify pgrst, 'reload schema';