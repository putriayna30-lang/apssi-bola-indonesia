-- Sprint 17.3: Auth PDP Consent & Self-Registration RPC
-- Record affirmative consent upon signup / login under UU PDP No. 27/2022

create or replace function public.record_auth_consent(
  _consent_type text default 'data_processing',
  _terms_version text default 'v1.0'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_consent_id uuid;
  v_request_headers jsonb;
  v_ip_address text;
  v_user_agent text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Hanya pengguna terautentikasi yang dapat mencatat persetujuan data.' using errcode = '42501';
  end if;

  if _consent_type not in ('data_processing', 'child_safeguarding_guardian_consent', 'media_release', 'medical_consent') then
    raise exception 'Tipe persetujuan tidak valid: %', _consent_type using errcode = '22023';
  end if;

  v_request_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  v_ip_address := coalesce(v_request_headers ->> 'x-real-ip', split_part(v_request_headers ->> 'x-forwarded-for', ',', 1));
  v_user_agent := v_request_headers ->> 'user-agent';

  insert into public.consents (
    user_id,
    given_by,
    consent_type,
    relationship,
    terms_version,
    consent_metadata,
    ip_address,
    user_agent
  ) values (
    v_user_id,
    v_user_id,
    _consent_type,
    'self',
    _terms_version,
    jsonb_build_object(
      'source', 'auth_registration',
      'recorded_at', now(),
      'description', 'Persetujuan syarat pemrosesan data pribadi saat pembuatan akun APSSI-BolaID'
    ),
    v_ip_address,
    v_user_agent
  )
  returning id into v_consent_id;

  return v_consent_id;
end $$;

revoke all on function public.record_auth_consent(text, text) from public, anon;
grant execute on function public.record_auth_consent(text, text) to authenticated;
