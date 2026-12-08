-- Migration: Sprint 17.5 Multi-Persona Onboarding & Self-Service Roles
-- Description: RPC for users to declare their primary operational persona in South Sulawesi football ecosystem

create or replace function public.select_user_persona(
  _persona public.app_role,
  _metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := (select auth.uid());
  v_allowed_personas text[] := array['player', 'parent_guardian', 'club_manager', 'coach', 'referee'];
  v_redirect_route text;
  v_metadata jsonb := coalesce(_metadata, '{}'::jsonb);
begin
  if v_caller is null then
    raise exception 'Akses ditolak: pengguna belum login.' using errcode = '42501';
  end if;

  if not (_persona::text = any(v_allowed_personas)) then
    raise exception 'Peran % tidak dapat dipilih secara mandiri.', _persona using errcode = '42501';
  end if;

  insert into public.user_roles (user_id, role)
  values (v_caller, _persona)
  on conflict (user_id, role) do nothing;

  insert into public.data_access_logs (
    accessor_user_id,
    target_user_id,
    access_type,
    resource_path,
    access_reason,
    metadata
  ) values (
    v_caller,
    v_caller,
    'audit_review',
    'user_roles',
    'Pengguna memilih persona operasional: ' || _persona::text,
    v_metadata || jsonb_build_object('persona', _persona::text)
  );

  case _persona::text
    when 'player' then
      v_redirect_route := '/verifikasi-identitas';
    when 'coach' then
      v_redirect_route := '/profil';
    when 'club_manager' then
      v_redirect_route := '/klub';
    when 'parent_guardian' then
      v_redirect_route := '/profil';
    when 'referee' then
      v_redirect_route := '/profil';
    else
      v_redirect_route := '/football-id';
  end case;

  insert into public.audit_logs (
    table_name, record_id, action, new_data, changed_by
  ) values (
    'user_roles',
    v_caller,
    'USER_PERSONA_SELECTED',
    jsonb_build_object('persona', _persona::text, 'redirect_route', v_redirect_route),
    v_caller
  );

  return jsonb_build_object(
    'success', true,
    'persona', _persona::text,
    'redirect_route', v_redirect_route
  );
end;
$$;

alter table public.audit_logs drop constraint if exists audit_logs_action_check;
alter table public.audit_logs add constraint audit_logs_action_check check (
  action in (
    'INSERT','UPDATE','DELETE','STATUS_CHANGE','NAME_CORRECTION_REQUESTED',
    'NAME_CORRECTION_APPROVED','NAME_CORRECTION_REJECTED','NAME_CORRECTION_CANCELLED',
    'PHONE_VERIFIED','USER_PERSONA_SELECTED'
  )
);

revoke all on function public.select_user_persona(public.app_role, jsonb) from public, anon;
grant execute on function public.select_user_persona(public.app_role, jsonb) to authenticated;
