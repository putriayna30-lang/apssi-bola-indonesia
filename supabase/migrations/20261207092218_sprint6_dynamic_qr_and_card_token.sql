create extension if not exists pgcrypto with schema extensions;

alter table public.football_ids
	add column if not exists qr_security_salt text not null
	default encode(extensions.gen_random_bytes(32), 'hex');

revoke select on public.football_ids from authenticated;
grant select (id, user_id, code, status, issued_at, created_at, updated_at)
	on public.football_ids to authenticated;

create or replace function public.get_my_dynamic_qr_token()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
	v_uid uuid := (select auth.uid());
	v_fid record;
	v_now timestamptz := clock_timestamp();
	v_epoch bigint;
	v_window bigint;
	v_token text;
	v_expires_in integer;
begin
	if v_uid is null then
		raise exception 'Tidak terautentikasi' using errcode = '42501';
	end if;

	select fi.code, fi.status, fi.qr_security_salt
	into v_fid
	from public.football_ids fi
	where fi.user_id = v_uid;
	if not found then
		raise exception 'Football ID tidak ditemukan' using errcode = 'P0002';
	end if;

	if v_fid.status = 'active' then
		v_epoch := floor(extract(epoch from v_now))::bigint;
		v_window := floor(v_epoch::numeric / 30)::bigint;
		v_expires_in := 30 - (v_epoch % 30)::integer;
		v_token := substr(
			encode(
				extensions.hmac(
					convert_to(v_fid.code || ':' || v_window::text, 'UTF8'),
					convert_to(v_fid.qr_security_salt, 'UTF8'),
					'sha256'
				),
				'hex'
			),
			1,
			24
		);
	end if;

	return jsonb_build_object(
		'code', v_fid.code,
		'status', v_fid.status,
		'token', v_token,
		'window', v_window,
		'expires_in', coalesce(v_expires_in, 0),
		'timestamp', v_now
	);
end;
$$;
revoke all on function public.get_my_dynamic_qr_token() from public, anon;
grant execute on function public.get_my_dynamic_qr_token() to authenticated;

create or replace function public.verify_football_id_v2(
	_code text,
	_token text default null,
	_window bigint default null
)
returns table (
	code text,
	status public.football_id_status,
	issued_at timestamptz,
	verified_at timestamptz,
	display_name text,
	avatar_url text,
	organization_name text,
	is_live_token_valid boolean,
	verification_mode text,
	scanned_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
	v_fid record;
	v_now timestamptz := clock_timestamp();
	v_current_window bigint;
	v_expected_token text;
	v_token_matches boolean := false;
begin
	if _code is null or length(btrim(_code)) > 40 then
		return;
	end if;

	select
		fi.code,
		fi.status,
		fi.issued_at,
		verification.verified_at,
		fi.qr_security_salt,
		p.full_name as display_name,
		p.avatar_url,
		organization.name as organization_name
	into v_fid
	from public.football_ids fi
	join public.profiles p on p.id = fi.user_id
	left join lateral (
		select iv.verified_at
		from public.identity_verifications iv
		where iv.user_id = fi.user_id and iv.status = 'verified'
		order by iv.verified_at desc nulls last
		limit 1
	) verification on true
	left join lateral (
		select o.name
		from public.organization_memberships m
		join public.organizations o on o.id = m.organization_id
		where m.user_id = fi.user_id and m.status = 'active'
		order by m.created_at desc
		limit 1
	) organization on true
	where fi.code = upper(btrim(_code));

	if not found then
		return;
	end if;

	if v_fid.status = 'active'
		and _token ~ '^[0-9a-fA-F]{24}$'
		and _window is not null then
		v_current_window := floor(extract(epoch from v_now) / 30)::bigint;
		if _window between v_current_window - 1 and v_current_window + 1 then
			v_expected_token := substr(
				encode(
					extensions.hmac(
						convert_to(v_fid.code || ':' || _window::text, 'UTF8'),
						convert_to(v_fid.qr_security_salt, 'UTF8'),
						'sha256'
					),
					'hex'
				),
				1,
				24
			);
			v_token_matches := lower(_token) = v_expected_token;
		end if;
	end if;

	return query select
		v_fid.code::text,
		v_fid.status::public.football_id_status,
		v_fid.issued_at::timestamptz,
		v_fid.verified_at::timestamptz,
		v_fid.display_name::text,
		v_fid.avatar_url::text,
		v_fid.organization_name::text,
		v_token_matches,
		case
			when v_fid.status <> 'active' then 'inactive_id'
			when v_token_matches then 'dynamic_live_qr'
			when _token is not null then 'expired_dynamic_qr'
			else 'static_code_search'
		end,
		v_now;
end;
$$;
revoke all on function public.verify_football_id_v2(text, text, bigint) from public;
grant execute on function public.verify_football_id_v2(text, text, bigint) to anon, authenticated;