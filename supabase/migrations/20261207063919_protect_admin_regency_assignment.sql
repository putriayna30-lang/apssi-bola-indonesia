create or replace function public.prevent_admin_self_regency_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
	if old.id = (select auth.uid())
		and new.regency is distinct from old.regency
		and (
			public.has_role(old.id, 'platform_super_admin'::public.app_role)
			or public.has_role(old.id, 'pssi_provincial_admin'::public.app_role)
			or public.has_role(old.id, 'pssi_regional_admin'::public.app_role)
			or public.has_role(old.id, 'apssi_provincial_admin'::public.app_role)
			or public.has_role(old.id, 'apssi_regional_admin'::public.app_role)
		) then
		raise exception 'Wilayah tugas admin hanya dapat diubah oleh administrator platform.' using errcode = '42501';
	end if;
	return new;
end;
$$;
revoke all on function public.prevent_admin_self_regency_change() from public, anon, authenticated;

create trigger profiles_prevent_admin_self_regency_change
before update of regency on public.profiles
for each row
execute function public.prevent_admin_self_regency_change();
