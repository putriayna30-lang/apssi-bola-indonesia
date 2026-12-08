-- Migration: Sprint 17.1 - Remove Match Event RPC and Operational Fixes
-- Description: RPC to rollback/delete incorrect match events by tournament organizers.

create or replace function public.remove_match_event(_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_comp uuid;
  v_match_id uuid;
  v_authorized boolean := false;
  v_old_data jsonb;
begin
  if v_caller is null then
    raise exception 'Tidak terautentikasi' using errcode = '42501';
  end if;

  select me.match_id, m.competition_id, jsonb_build_object(
    'event_type', me.event_type,
    'minute', me.minute,
    'roster_id', me.roster_id,
    'competition_team_id', me.competition_team_id
  )
  into v_match_id, v_comp, v_old_data
  from public.match_events me
  join public.matches m on m.id = me.match_id
  where me.id = _event_id;

  if not found then
    raise exception 'Peristiwa pertandingan tidak ditemukan.' using errcode = 'P0002';
  end if;

  select exists (
    select 1 from public.competitions c
    join public.organization_memberships om on om.organization_id = c.organization_id
    where c.id = v_comp and om.user_id = v_caller and om.status = 'active'
  ) into v_authorized;

  if not v_authorized then
    select exists (
      select 1 from public.user_roles ur
      where ur.user_id = v_caller
      and ur.role::text in ('platform_super_admin', 'pssi_provincial_admin', 'apssi_provincial_admin')
    ) into v_authorized;
  end if;

  if not v_authorized then
    raise exception 'Hanya panitia penyelenggara yang berhak menghapus kejadian pertandingan.' using errcode = '42501';
  end if;

  delete from public.match_events where id = _event_id;

  insert into public.audit_logs (table_name, record_id, action, new_data, changed_by)
  values ('match_events', _event_id, 'DELETE', v_old_data, v_caller);

  return jsonb_build_object('success', true, 'event_id', _event_id, 'match_id', v_match_id);
end;
$$;

revoke all on function public.remove_match_event(uuid) from public, anon;
grant execute on function public.remove_match_event(uuid) to authenticated;
