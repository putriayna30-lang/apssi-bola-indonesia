-- Migration: Sprint 24 Regional Branch Dashboard RPC
-- Description: Mengambil ringkasan cabang dan metrik lokal untuk pengurus Askab/Askot dan DPC APSSI

create or replace function public.get_my_regional_branch_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_mandate record;
  v_regency record;
  v_total_clubs bigint := 0;
  v_total_coaches bigint := 0;
  v_total_referees bigint := 0;
  v_total_competitions bigint := 0;
begin
  if v_caller is null then
    raise exception 'Tidak terautentikasi' using errcode = '42501';
  end if;

  select m.*, o.id as org_id, o.name as org_name, o.kind as org_kind, o.code as org_code, o.regency_id
  into v_mandate
  from public.admin_mandates m
  join public.organizations o on o.id = m.organization_id
  where m.user_id = v_caller
    and m.status = 'active'
    and m.role in ('pssi_regional_admin', 'apssi_regional_admin')
    and ((m.role = 'pssi_regional_admin' and o.kind = 'pssi')
      or (m.role = 'apssi_regional_admin' and o.kind = 'apssi'))
  order by m.created_at desc
  limit 1;

  if not found or v_mandate.regency_id is null then
    return jsonb_build_object('has_branch', false);
  end if;

  select id, code, name, type
  into v_regency
  from public.regencies
  where id = v_mandate.regency_id;

  if not found then
    return jsonb_build_object('has_branch', false);
  end if;

  select count(*) into v_total_clubs
  from public.organizations
  where kind in ('club', 'ssb', 'academy')
    and (regency_id = v_mandate.regency_id
      or regency ilike '%' || replace(replace(v_regency.name, 'Kabupaten ', ''), 'Kota ', '') || '%');

  select count(distinct c.id) into v_total_coaches
  from public.coaches c
  join public.identity_verifications iv on iv.user_id = c.user_id
  where iv.status = 'verified'
    and iv.regency ilike '%' || replace(replace(v_regency.name, 'Kabupaten ', ''), 'Kota ', '') || '%';

  select count(distinct r.id) into v_total_referees
  from public.referees r
  where r.regency_id = v_mandate.regency_id;

  select count(*) into v_total_competitions
  from public.competitions
  where organization_id = v_mandate.org_id;

  return jsonb_build_object(
    'has_branch', true,
    'branch', jsonb_build_object(
      'mandate_id', v_mandate.id,
      'organization_id', v_mandate.org_id,
      'organization_name', v_mandate.org_name,
      'organization_kind', v_mandate.org_kind,
      'organization_code', v_mandate.org_code,
      'role', v_mandate.role,
      'position', v_mandate.position,
      'sk_number', v_mandate.sk_number,
      'sk_date', v_mandate.sk_date,
      'start_date', v_mandate.start_date,
      'end_date', v_mandate.end_date,
      'sk_document_url', v_mandate.sk_document_url
    ),
    'regency', jsonb_build_object(
      'id', v_regency.id,
      'code', v_regency.code,
      'name', v_regency.name,
      'type', v_regency.type
    ),
    'metrics', jsonb_build_object(
      'total_clubs', v_total_clubs,
      'total_coaches', v_total_coaches,
      'total_referees', v_total_referees,
      'total_competitions', v_total_competitions
    )
  );
end;
$$;

revoke all on function public.get_my_regional_branch_dashboard() from public, anon;
grant execute on function public.get_my_regional_branch_dashboard() to authenticated;
notify pgrst, 'reload schema';