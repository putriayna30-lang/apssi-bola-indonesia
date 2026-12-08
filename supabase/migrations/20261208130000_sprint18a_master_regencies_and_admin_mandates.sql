-- Migration: Sprint 18A Master Regencies, Organization Hierarchy, and Admin Mandates
-- Description: Master 24 regencies/cities, 48 branch organizations, and hierarchical mandate management RPC

create table if not exists public.regencies (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null unique,
  type text not null check (type in ('kabupaten', 'kota')),
  province text not null default 'Sulawesi Selatan',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

grant select on public.regencies to anon, authenticated;
grant all on public.regencies to service_role;
alter table public.regencies enable row level security;
drop policy if exists "regencies read public" on public.regencies;
create policy "regencies read public" on public.regencies for select to anon, authenticated using (is_active);

insert into public.regencies (code, name, type) values
  ('73.01', 'Kabupaten Kepulauan Selayar', 'kabupaten'),
  ('73.02', 'Kabupaten Bulukumba', 'kabupaten'),
  ('73.03', 'Kabupaten Bantaeng', 'kabupaten'),
  ('73.04', 'Kabupaten Jeneponto', 'kabupaten'),
  ('73.05', 'Kabupaten Takalar', 'kabupaten'),
  ('73.06', 'Kabupaten Gowa', 'kabupaten'),
  ('73.07', 'Kabupaten Sinjai', 'kabupaten'),
  ('73.08', 'Kabupaten Maros', 'kabupaten'),
  ('73.09', 'Kabupaten Pangkajene dan Kepulauan', 'kabupaten'),
  ('73.10', 'Kabupaten Barru', 'kabupaten'),
  ('73.11', 'Kabupaten Bone', 'kabupaten'),
  ('73.12', 'Kabupaten Soppeng', 'kabupaten'),
  ('73.13', 'Kabupaten Wajo', 'kabupaten'),
  ('73.14', 'Kabupaten Sidenreng Rappang', 'kabupaten'),
  ('73.15', 'Kabupaten Pinrang', 'kabupaten'),
  ('73.16', 'Kabupaten Enrekang', 'kabupaten'),
  ('73.17', 'Kabupaten Luwu', 'kabupaten'),
  ('73.18', 'Kabupaten Tana Toraja', 'kabupaten'),
  ('73.22', 'Kabupaten Luwu Utara', 'kabupaten'),
  ('73.24', 'Kabupaten Luwu Timur', 'kabupaten'),
  ('73.26', 'Kabupaten Toraja Utara', 'kabupaten'),
  ('73.71', 'Kota Makassar', 'kota'),
  ('73.72', 'Kota Parepare', 'kota'),
  ('73.73', 'Kota Palopo', 'kota')
on conflict (code) do update set name = excluded.name, type = excluded.type;

alter table public.organizations
  add column if not exists parent_id uuid references public.organizations(id) on delete restrict,
  add column if not exists regency_id uuid references public.regencies(id) on delete set null,
  add column if not exists org_level text not null default 'local' check (org_level in ('provincial', 'regional', 'local')),
  add column if not exists code text unique,
  add column if not exists address text,
  add column if not exists contact_email text,
  add column if not exists contact_phone text;

create index if not exists org_parent_idx on public.organizations(parent_id);
create index if not exists org_regency_idx on public.organizations(regency_id);
create index if not exists org_level_idx on public.organizations(org_level);

update public.organizations set org_level = 'provincial', code = 'PSSI-SULSEL', description = 'Asosiasi Provinsi PSSI Sulawesi Selatan - Induk Cabang Olahraga Sepakbola Wilayah Sulsel.' where kind = 'pssi' and name ilike '%Asprov%';
update public.organizations set org_level = 'provincial', code = 'APSSI-SULSEL', description = 'Asosiasi Pelatih Sepakbola Seluruh Indonesia DPD Sulawesi Selatan.' where kind = 'apssi' and name ilike '%APSSI%';

do $$
declare
  v_asprov_id uuid;
  v_r record;
  v_org_name text;
  v_code text;
begin
  select id into v_asprov_id from public.organizations where code = 'PSSI-SULSEL' limit 1;
  if v_asprov_id is not null then
    for v_r in select id, code, name, type from public.regencies loop
      if v_r.type = 'kota' then
        v_org_name := 'Askot PSSI ' || replace(v_r.name, 'Kota ', '');
        v_code := 'PSSI-KT-' || replace(v_r.code, '.', '');
      else
        v_org_name := 'Askab PSSI ' || replace(v_r.name, 'Kabupaten ', '');
        v_code := 'PSSI-KB-' || replace(v_r.code, '.', '');
      end if;
      insert into public.organizations (name, kind, parent_id, regency_id, regency, org_level, code, description)
      values (v_org_name, 'pssi', v_asprov_id, v_r.id, v_r.name, 'regional', v_code, 'Asosiasi PSSI tingkat ' || v_r.name || ', yurisdiksi sepakbola resmi binaan Asprov PSSI Sulsel.')
      on conflict (code) do update set name = excluded.name, parent_id = excluded.parent_id, regency_id = excluded.regency_id, regency = excluded.regency;
    end loop;
  end if;
end $$;

do $$
declare
  v_apssi_prov_id uuid;
  v_r record;
  v_org_name text;
  v_code text;
begin
  select id into v_apssi_prov_id from public.organizations where code = 'APSSI-SULSEL' limit 1;
  if v_apssi_prov_id is not null then
    for v_r in select id, code, name from public.regencies loop
      v_org_name := 'DPC APSSI ' || replace(replace(v_r.name, 'Kabupaten ', ''), 'Kota ', '');
      v_code := 'APSSI-DPC-' || replace(v_r.code, '.', '');
      insert into public.organizations (name, kind, parent_id, regency_id, regency, org_level, code, description)
      values (v_org_name, 'apssi', v_apssi_prov_id, v_r.id, v_r.name, 'regional', v_code, 'Dewan Pengurus Cabang APSSI ' || v_r.name || ', pembinaan pelatih & SSB binaan DPD APSSI Sulsel.')
      on conflict (code) do update set name = excluded.name, parent_id = excluded.parent_id, regency_id = excluded.regency_id, regency = excluded.regency;
    end loop;
  end if;
end $$;

create table if not exists public.admin_mandates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role public.app_role not null,
  position text not null,
  sk_number text not null,
  sk_date date not null default current_date,
  start_date date not null default current_date,
  end_date date,
  sk_document_url text,
  status text not null default 'active' check (status in ('active', 'inactive', 'revoked', 'expired')),
  granted_by uuid references auth.users(id) on delete set null,
  revoked_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  revocation_reason text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists admin_mandates_user_idx on public.admin_mandates(user_id);
create index if not exists admin_mandates_org_idx on public.admin_mandates(organization_id);
create index if not exists admin_mandates_status_idx on public.admin_mandates(status);
create index if not exists admin_mandates_role_idx on public.admin_mandates(role);
revoke all on public.admin_mandates from anon, authenticated;
grant select on public.admin_mandates to authenticated;
alter table public.admin_mandates enable row level security;

drop policy if exists "admin mandates read policy" on public.admin_mandates;
create policy "admin mandates read policy" on public.admin_mandates for select to authenticated using (
  user_id = (select auth.uid())
  or (select public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role))
  or (select public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role))
  or ((select public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role)) and exists (select 1 from public.organizations o where o.id = admin_mandates.organization_id and o.kind = 'pssi'))
  or ((select public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role)) and exists (select 1 from public.organizations o where o.id = admin_mandates.organization_id and o.kind = 'apssi'))
);

alter table public.data_access_logs drop constraint if exists data_access_logs_access_type_check;
alter table public.data_access_logs add constraint data_access_logs_access_type_check check (access_type in ('view_identity_document','view_guardian_document','export_card_pdf','investigate_duplicate','audit_review','club_registration_review','WRITE'));

alter table public.audit_logs drop constraint if exists audit_logs_action_check;
alter table public.audit_logs add constraint audit_logs_action_check check (action in ('INSERT','UPDATE','DELETE','STATUS_CHANGE','NAME_CORRECTION_REQUESTED','NAME_CORRECTION_APPROVED','NAME_CORRECTION_REJECTED','NAME_CORRECTION_CANCELLED','PHONE_VERIFIED','USER_PERSONA_SELECTED'));

create or replace function public.grant_admin_mandate(
  _user_id uuid,
  _organization_id uuid,
  _role public.app_role,
  _position text,
  _sk_number text,
  _sk_date date,
  _end_date date default null,
  _sk_document_url text default null,
  _notes text default null
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_granter_id uuid := (select auth.uid());
  v_is_super_admin boolean;
  v_is_pssi_prov boolean;
  v_is_apssi_prov boolean;
  v_target_org record;
  v_target_profile record;
  v_mandate_id uuid;
  v_computed_end_date date;
  v_has_conflicting_role boolean;
begin
  if v_granter_id is null then raise exception 'Akses ditolak: pengguna belum terautentikasi.' using errcode = '42501'; end if;
  v_is_super_admin := public.has_role(v_granter_id, 'platform_super_admin'::public.app_role);
  v_is_pssi_prov := public.has_role(v_granter_id, 'pssi_provincial_admin'::public.app_role);
  v_is_apssi_prov := public.has_role(v_granter_id, 'apssi_provincial_admin'::public.app_role);
  if not (v_is_super_admin or v_is_pssi_prov or v_is_apssi_prov) then raise exception 'Hanya Super Admin, Asprov PSSI, atau DPD APSSI yang memiliki otoritas mengangkat pengurus.' using errcode = '42501'; end if;

  select id, name, kind, org_level, regency into v_target_org from public.organizations where id = _organization_id;
  if not found then raise exception 'Organisasi tujuan tidak ditemukan.' using errcode = 'P0002'; end if;
  select id, full_name, regency into v_target_profile from public.profiles where id = _user_id;
  if not found then raise exception 'Pengguna penerima mandat tidak ditemukan.' using errcode = 'P0002'; end if;

  if not v_is_super_admin then
    if v_is_pssi_prov then
      if v_target_org.kind <> 'pssi' then raise exception 'Pelanggaran Yurisdiksi: Asprov PSSI hanya berwenang mengangkat pengurus PSSI.' using errcode = '42501'; end if;
      if _role not in ('pssi_provincial_admin', 'pssi_regional_admin') then raise exception 'Peran yang diangkat tidak sesuai dengan hierarki PSSI.' using errcode = '42501'; end if;
    elsif v_is_apssi_prov then
      if v_target_org.kind <> 'apssi' then raise exception 'Pelanggaran Yurisdiksi: DPD APSSI hanya berwenang mengangkat pengurus APSSI.' using errcode = '42501'; end if;
      if _role not in ('apssi_provincial_admin', 'apssi_regional_admin') then raise exception 'Peran yang diangkat tidak sesuai dengan hierarki APSSI.' using errcode = '42501'; end if;
    end if;
  end if;

  if not v_is_super_admin then
    if v_target_org.kind = 'pssi' then
      select exists (select 1 from public.user_roles where user_id = _user_id and role in ('apssi_provincial_admin', 'apssi_regional_admin')) into v_has_conflicting_role;
      if v_has_conflicting_role then raise exception 'Konflik Kepentingan: Pengguna ini memegang peran aktif di APSSI.' using errcode = '23505'; end if;
    elsif v_target_org.kind = 'apssi' then
      select exists (select 1 from public.user_roles where user_id = _user_id and role in ('pssi_provincial_admin', 'pssi_regional_admin')) into v_has_conflicting_role;
      if v_has_conflicting_role then raise exception 'Konflik Kepentingan: Pengguna ini memegang peran aktif di PSSI.' using errcode = '23505'; end if;
    end if;
  end if;

  v_computed_end_date := coalesce(_end_date, (_sk_date + interval '4 years')::date);
  update public.admin_mandates set status = 'inactive', updated_at = now(), notes = coalesce(notes || ' | ', '') || 'Digantikan mandat baru SK: ' || trim(_sk_number) where user_id = _user_id and organization_id = _organization_id and status = 'active';

  insert into public.admin_mandates (user_id, organization_id, role, position, sk_number, sk_date, start_date, end_date, sk_document_url, status, granted_by, notes)
  values (_user_id, _organization_id, _role, trim(_position), trim(_sk_number), _sk_date, _sk_date, v_computed_end_date, nullif(trim(_sk_document_url), ''), 'active', v_granter_id, nullif(trim(_notes), ''))
  returning id into v_mandate_id;

  insert into public.user_roles (user_id, role) values (_user_id, _role) on conflict (user_id, role) do nothing;
  insert into public.organization_memberships (organization_id, user_id, position, status)
  values (_organization_id, _user_id, trim(_position), 'approved')
  on conflict (organization_id, user_id) do update set position = excluded.position, status = 'approved', created_at = now();

  if v_target_org.org_level = 'regional' and v_target_org.regency is not null then
    update public.profiles set regency = v_target_org.regency, updated_at = now() where id = _user_id and (regency is null or trim(regency) = '');
  end if;

  insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
  values ('admin_mandates', v_mandate_id, 'INSERT', jsonb_build_object('mandate_id', v_mandate_id, 'user_id', _user_id, 'org_name', v_target_org.name, 'role', _role, 'position', _position, 'sk_number', _sk_number, 'granted_by', v_granter_id), v_granter_id);

  insert into public.data_access_logs (accessor_user_id, target_user_id, access_type, resource_path, access_reason, metadata)
  values (v_granter_id, _user_id, 'WRITE', '/admin/pengurus/mandat', 'Pengangkatan Mandat Kepengurusan Resmi: ' || trim(_position) || ' di ' || v_target_org.name, jsonb_build_object('sk_number', _sk_number, 'role', _role));

  return jsonb_build_object('success', true, 'mandate_id', v_mandate_id, 'user_name', v_target_profile.full_name, 'organization', v_target_org.name, 'position', trim(_position), 'role', _role, 'sk_number', trim(_sk_number), 'end_date', v_computed_end_date);
end;
$$;
revoke all on function public.grant_admin_mandate(uuid, uuid, public.app_role, text, text, date, date, text, text) from anon, public;
grant execute on function public.grant_admin_mandate(uuid, uuid, public.app_role, text, text, date, date, text, text) to authenticated;

create or replace function public.revoke_admin_mandate(_mandate_id uuid, _reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_revoker_id uuid := (select auth.uid());
  v_mandate record;
  v_target_org record;
  v_is_super_admin boolean;
  v_is_pssi_prov boolean;
  v_is_apssi_prov boolean;
  v_remaining_mandates_count int;
begin
  if v_revoker_id is null then raise exception 'Akses ditolak: pengguna belum login.' using errcode = '42501'; end if;
  if _reason is null or length(trim(_reason)) < 5 then raise exception 'Alasan pencabutan mandat wajib diisi (minimal 5 karakter).' using errcode = '22023'; end if;
  select m.*, p.full_name as member_name into v_mandate from public.admin_mandates m join public.profiles p on p.id = m.user_id where m.id = _mandate_id;
  if not found then raise exception 'Mandat kepengurusan tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_mandate.status <> 'active' then raise exception 'Mandat sudah tidak aktif (%).', v_mandate.status using errcode = '22023'; end if;
  select id, name, kind into v_target_org from public.organizations where id = v_mandate.organization_id;

  v_is_super_admin := public.has_role(v_revoker_id, 'platform_super_admin'::public.app_role);
  v_is_pssi_prov := public.has_role(v_revoker_id, 'pssi_provincial_admin'::public.app_role);
  v_is_apssi_prov := public.has_role(v_revoker_id, 'apssi_provincial_admin'::public.app_role);
  if not (v_is_super_admin or v_is_pssi_prov or v_is_apssi_prov) then raise exception 'Anda tidak memiliki wewenang untuk mencabut mandat kepengurusan.' using errcode = '42501'; end if;
  if not v_is_super_admin then
    if v_is_pssi_prov and v_target_org.kind <> 'pssi' then raise exception 'Asprov PSSI tidak berwenang mencabut mandat di luar yurisdiksi PSSI.' using errcode = '42501'; end if;
    if v_is_apssi_prov and v_target_org.kind <> 'apssi' then raise exception 'DPD APSSI tidak berwenang mencabut mandat di luar yurisdiksi APSSI.' using errcode = '42501'; end if;
  end if;

  update public.admin_mandates set status = 'revoked', revoked_by = v_revoker_id, revoked_at = now(), revocation_reason = trim(_reason), updated_at = now() where id = _mandate_id;
  update public.organization_memberships set status = 'revoked' where organization_id = v_mandate.organization_id and user_id = v_mandate.user_id;
  select count(*) into v_remaining_mandates_count from public.admin_mandates where user_id = v_mandate.user_id and role = v_mandate.role and status = 'active';
  if v_remaining_mandates_count = 0 then delete from public.user_roles where user_id = v_mandate.user_id and role = v_mandate.role; end if;

  insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
  values ('admin_mandates', _mandate_id, 'STATUS_CHANGE', jsonb_build_object('status', 'revoked', 'user_id', v_mandate.user_id, 'reason', _reason, 'revoked_by', v_revoker_id), v_revoker_id);
  return jsonb_build_object('success', true, 'mandate_id', _mandate_id, 'member_name', v_mandate.member_name, 'organization', v_target_org.name, 'status', 'revoked');
end;
$$;
revoke all on function public.revoke_admin_mandate(uuid, text) from anon, public;
grant execute on function public.revoke_admin_mandate(uuid, text) to authenticated;

create or replace function public.get_regional_branches_summary(_kind text default null)
returns table (regency_id uuid, regency_code text, regency_name text, regency_type text, pssi_org_id uuid, pssi_org_name text, pssi_active_mandates_count bigint, apssi_org_id uuid, apssi_org_name text, apssi_active_mandates_count bigint)
language sql stable security definer set search_path = public as $$
  select r.id, r.code, r.name, r.type,
    o_pssi.id, o_pssi.name,
    (select count(*) from public.admin_mandates m where m.organization_id = o_pssi.id and m.status = 'active'),
    o_apssi.id, o_apssi.name,
    (select count(*) from public.admin_mandates m where m.organization_id = o_apssi.id and m.status = 'active')
  from public.regencies r
  left join public.organizations o_pssi on o_pssi.regency_id = r.id and o_pssi.kind = 'pssi' and o_pssi.org_level = 'regional'
  left join public.organizations o_apssi on o_apssi.regency_id = r.id and o_apssi.kind = 'apssi' and o_apssi.org_level = 'regional'
  where r.is_active = true
  order by r.type desc, r.name asc;
$$;
grant execute on function public.get_regional_branches_summary(text) to anon, authenticated;

notify pgrst, 'reload schema';
