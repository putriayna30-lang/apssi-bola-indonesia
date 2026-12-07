create extension if not exists pgcrypto with schema extensions;

alter table public.profiles
	add column if not exists phone_verified boolean not null default false,
	add column if not exists phone_verified_at timestamptz;

create table public.phone_verification_codes (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null references public.profiles(id) on delete cascade,
	phone text not null,
	code_hash text not null,
	attempts integer not null default 0,
	expires_at timestamptz not null,
	verified_at timestamptz,
	created_at timestamptz not null default now()
);
create index phone_verification_user_idx
	on public.phone_verification_codes(user_id, created_at desc);

alter table public.phone_verification_codes enable row level security;
revoke all on public.phone_verification_codes from anon, authenticated;

create or replace function public.request_phone_verification_otp(_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_digits text;
	v_phone text;
	v_code text;
	v_recent_count integer;
	v_day_count integer;
	v_expires timestamptz := now() + interval '10 minutes';
	v_pilot boolean := coalesce(nullif(current_setting('app.phone_verification_pilot', true), ''), 'true') = 'true';
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;

	v_digits := regexp_replace(coalesce(_phone, ''), '[^0-9]', '', 'g');
	if coalesce(_phone, '') ~ '^\+62'
		and char_length(v_digits) between 10 and 14 then
		v_phone := '+62' || substring(v_digits from 3);
	elsif coalesce(_phone, '') ~ '^62'
		and char_length(v_digits) between 10 and 14 then
		v_phone := '+62' || substring(v_digits from 3);
	elsif coalesce(_phone, '') ~ '^08'
		and char_length(v_digits) between 10 and 14 then
		v_phone := '+62' || substring(v_digits from 2);
	else
		raise exception 'Format nomor telepon Indonesia tidak valid.' using errcode = '22023';
	end if;

	select count(*) into v_recent_count
	from public.phone_verification_codes
	where user_id = v_actor and created_at >= now() - interval '60 seconds';
	if v_recent_count >= 1 then
		raise exception 'Terlalu sering meminta OTP. Coba lagi setelah 60 detik.' using errcode = '42900';
	end if;

	select count(*) into v_day_count
	from public.phone_verification_codes
	where user_id = v_actor and created_at >= now() - interval '24 hours';
	if v_day_count >= 5 then
		raise exception 'Batas lima permintaan OTP dalam 24 jam tercapai.' using errcode = '42900';
	end if;

	v_code := lpad((floor(random() * 1000000))::integer::text, 6, '0');
	insert into public.phone_verification_codes (user_id, phone, code_hash, expires_at)
	values (v_actor, v_phone, extensions.crypt(v_code, extensions.gen_salt('bf')), v_expires);

	if v_pilot then
		return jsonb_build_object('phone', v_phone, 'expires_at', v_expires, 'pilot_code', v_code);
	end if;
	return jsonb_build_object('phone', v_phone, 'expires_at', v_expires, 'delivery', 'queued');
end;
$$;
revoke all on function public.request_phone_verification_otp(text) from public, anon;
grant execute on function public.request_phone_verification_otp(text) to authenticated;

create or replace function public.verify_phone_verification_otp(_phone text, _code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
	v_actor uuid := (select auth.uid());
	v_digits text;
	v_phone text;
	v_ticket public.phone_verification_codes%rowtype;
begin
	if v_actor is null then
		raise exception 'Authentication required' using errcode = '42501';
	end if;
	if _code !~ '^\d{6}$' then
		raise exception 'Kode OTP harus tepat 6 digit angka.' using errcode = '22023';
	end if;

	v_digits := regexp_replace(coalesce(_phone, ''), '[^0-9]', '', 'g');
	if coalesce(_phone, '') ~ '^\+62' and char_length(v_digits) between 10 and 14 then
		v_phone := '+62' || substring(v_digits from 3);
	elsif coalesce(_phone, '') ~ '^62' and char_length(v_digits) between 10 and 14 then
		v_phone := '+62' || substring(v_digits from 3);
	elsif coalesce(_phone, '') ~ '^08' and char_length(v_digits) between 10 and 14 then
		v_phone := '+62' || substring(v_digits from 2);
	else
		raise exception 'Format nomor telepon Indonesia tidak valid.' using errcode = '22023';
	end if;

	select * into v_ticket
	from public.phone_verification_codes
	where user_id = v_actor
		and phone = v_phone
		and verified_at is null
		and expires_at > now()
	order by created_at desc
	limit 1
	for update;
	if not found then
		raise exception 'Kode OTP tidak ditemukan atau sudah kedaluwarsa.' using errcode = '22023';
	end if;
	if v_ticket.attempts >= 5 then
		update public.phone_verification_codes set expires_at = now() where id = v_ticket.id;
		raise exception 'Kode OTP dibatalkan karena terlalu banyak percobaan.' using errcode = '42900';
	end if;
	if v_ticket.code_hash <> extensions.crypt(_code, v_ticket.code_hash) then
		update public.phone_verification_codes
		set attempts = attempts + 1
		where id = v_ticket.id;
		raise exception 'Kode OTP tidak sesuai.' using errcode = '22023';
	end if;

	update public.phone_verification_codes
	set verified_at = now()
	where id = v_ticket.id;
	update public.profiles
	set phone = v_phone,
		phone_verified = true,
		phone_verified_at = now(),
		updated_at = now()
	where id = v_actor;
	insert into public.audit_logs (
		table_name, record_id, action, old_data, new_data, changed_by
	)
	values (
		'profiles', v_actor, 'PHONE_VERIFIED',
		jsonb_build_object('phone_verified', false),
		jsonb_build_object('phone', v_phone, 'phone_verified', true),
		v_actor
	);
	return true;
end;
$$;
revoke all on function public.verify_phone_verification_otp(text, text) from public, anon;
grant execute on function public.verify_phone_verification_otp(text, text) to authenticated;

alter table public.audit_logs drop constraint if exists audit_logs_action_check;
alter table public.audit_logs add constraint audit_logs_action_check check (
	action in (
		'INSERT','UPDATE','DELETE','STATUS_CHANGE','NAME_CORRECTION_REQUESTED',
		'NAME_CORRECTION_APPROVED','NAME_CORRECTION_REJECTED','NAME_CORRECTION_CANCELLED',
		'PHONE_VERIFIED'
	)
);

create or replace function public.get_my_data_access_logs()
returns table (
	accessor_name text,
	accessor_role text,
	access_type text,
	resource_path text,
	access_reason text,
	metadata jsonb,
	accessed_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $$
	select
		coalesce(p.full_name, 'Petugas APSSI-BolaID'),
		coalesce(
			(select ur.role::text
			 from public.user_roles ur
			 where ur.user_id = dal.accessor_user_id
			 order by ur.role::text
			 limit 1),
			'Tenaga Administrasi'
		),
		dal.access_type,
		null::text,
		dal.access_reason,
		dal.metadata,
		dal.accessed_at
	from public.data_access_logs dal
	left join public.profiles p on p.id = dal.accessor_user_id
	where dal.target_user_id = (select auth.uid())
	order by dal.accessed_at desc
	limit 50;
$$;
revoke all on function public.get_my_data_access_logs() from public, anon;
grant execute on function public.get_my_data_access_logs() to authenticated;
