create or replace function public.approve_player_registration(
	_registration_id uuid,
	_action text,
	_jersey_number integer,
	_rejection_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_registration public.player_registrations%rowtype;
	v_team public.teams%rowtype;
	v_authorized boolean;
	v_reason text := btrim(coalesce(_rejection_reason, ''));
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _action is null or _action not in ('approved', 'rejected') then
		raise exception 'Tindakan registrasi tidak valid.' using errcode = '22023';
	end if;
	if _action = 'approved' and (_jersey_number is null or _jersey_number < 1 or _jersey_number > 99) then
		raise exception 'Nomor punggung harus antara 1 sampai 99.' using errcode = '22023';
	end if;
	if _action = 'rejected' and char_length(v_reason) < 10 then
		raise exception 'Alasan penolakan wajib minimal 10 karakter.' using errcode = '22023';
	end if;

	select * into v_registration
	from public.player_registrations
	where id = _registration_id
	for update;
	if not found then
		raise exception 'Registrasi pemain tidak ditemukan.' using errcode = '22023';
	end if;
	select * into v_team from public.teams where id = v_registration.team_id;

	v_authorized := exists (
		select 1
		from public.organization_memberships om
		join public.user_roles ur on ur.user_id = om.user_id
		where om.organization_id = v_team.organization_id
			and om.user_id = v_actor
			and om.status = 'active'
			and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	);
	if not v_authorized then
		raise exception 'Tidak berwenang menyetujui registrasi tim ini.' using errcode = '42501';
	end if;

	if _action = 'approved' then
		begin
			update public.player_registrations
			set status = 'approved', approved_by = v_actor, approved_at = now(),
				jersey_number = _jersey_number, updated_at = now()
			where id = _registration_id;
		exception when unique_violation then
			raise exception 'Nomor punggung % sudah dipakai di tim ini.', _jersey_number using errcode = '23505';
		end;
	else
		update public.player_registrations
		set status = 'rejected', approved_by = v_actor, approved_at = now(),
			notes = v_reason, updated_at = now()
		where id = _registration_id;
	end if;

	insert into public.audit_logs (table_name, record_id, action, old_data, new_data, changed_by)
	values (
		'player_registrations', _registration_id,
		case when _action = 'approved' then 'PLAYER_REGISTRATION_APPROVED' else 'PLAYER_REGISTRATION_REJECTED' end,
		jsonb_build_object('status', v_registration.status, 'jersey_number', v_registration.jersey_number),
		jsonb_build_object('status', _action, 'jersey_number', case when _action = 'approved' then _jersey_number else v_registration.jersey_number end,
			'rejection_reason', case when _action = 'rejected' then v_reason else null end),
		v_actor
	);
end;
$$;
revoke all on function public.approve_player_registration(uuid, text, integer, text) from public, anon;
grant execute on function public.approve_player_registration(uuid, text, integer, text) to authenticated;

create or replace function public.get_my_managed_organizations()
returns table (id uuid, name text, kind public.organization_kind, "position" text)
language sql
security definer
set search_path = public
stable
as $$
	select distinct o.id, o.name, o.kind, om.position
	from public.organization_memberships om
	join public.organizations o on o.id = om.organization_id
	join public.user_roles ur on ur.user_id = om.user_id
	where om.user_id = (select auth.uid())
		and om.status = 'active'
		and ur.role in ('club_manager', 'academy_manager', 'organization_admin')
	order by o.name;
$$;
revoke all on function public.get_my_managed_organizations() from public, anon;
grant execute on function public.get_my_managed_organizations() to authenticated;
