create or replace function public.guard_minor_player_registration()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
	v_player public.players%rowtype;
	v_birth_date date;
	v_age integer;
begin
	select * into v_player from public.players where id = new.player_id;
	select iv.birth_date into v_birth_date
	from public.identity_verifications iv
	where iv.user_id = v_player.user_id and iv.status = 'verified'
	order by iv.verified_at desc nulls last limit 1;
	if v_birth_date is null then
		raise exception 'Tanggal lahir terverifikasi pemain tidak tersedia.' using errcode = '22023';
	end if;
	v_age := extract(year from age(current_date, v_birth_date))::integer;
	if v_age < 18 then
		if not exists (
			select 1 from public.player_guardians pg
			where pg.player_id = v_player.user_id
				and pg.verification_status = 'verified'
		) then
			raise exception 'Pemain anak wajib memiliki wali terverifikasi.' using errcode = '42501';
		end if;
		if new.guardian_consent_id is null then
			raise exception 'Pendaftaran pemain anak wajib mencantumkan persetujuan wali.' using errcode = '42501';
		end if;
		if not exists (
			select 1 from public.consents c
			where c.id = new.guardian_consent_id
				and c.user_id = v_player.user_id
				and c.status = 'granted'
				and c.consent_type = 'child_safeguarding_guardian_consent'
		) then
			raise exception 'Persetujuan wali tidak valid untuk pemain ini.' using errcode = '42501';
		end if;
	end if;
	return new;
end;
$$;
revoke all on function public.guard_minor_player_registration() from public, anon, authenticated;

drop trigger if exists player_registrations_guard_minor on public.player_registrations;
create trigger player_registrations_guard_minor
before insert or update of guardian_consent_id on public.player_registrations
for each row execute function public.guard_minor_player_registration();
