-- SPRINT 25: Storage Bucket mandate-documents & RLS Hardening

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'mandate-documents',
  'mandate-documents',
  false,
  5242880,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png'];

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'mandate documents admin upload'
  ) then
    create policy "mandate documents admin upload" on storage.objects
    for insert to authenticated
    with check (
      bucket_id = 'mandate-documents'
      and (
        public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
        or public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role)
        or public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role)
      )
    );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'mandate documents authorized read'
  ) then
    create policy "mandate documents authorized read" on storage.objects
    for select to authenticated
    using (
      bucket_id = 'mandate-documents'
      and (
        public.has_role((select auth.uid()), 'platform_super_admin'::public.app_role)
        or public.has_role((select auth.uid()), 'platform_security_admin'::public.app_role)
        or public.has_role((select auth.uid()), 'pssi_provincial_admin'::public.app_role)
        or public.has_role((select auth.uid()), 'pssi_regional_admin'::public.app_role)
        or public.has_role((select auth.uid()), 'apssi_provincial_admin'::public.app_role)
        or public.has_role((select auth.uid()), 'apssi_regional_admin'::public.app_role)
        or exists (
          select 1 from public.admin_mandates am
          where am.user_id = (select auth.uid())
            and am.sk_document_url like '%' || name || '%'
        )
      )
    );
  end if;
end;
$$;

create index if not exists idx_admin_mandates_user_status
  on public.admin_mandates(user_id, status);

create index if not exists idx_coaches_verification_status
  on public.coaches(status) where status = 'verified';

create index if not exists idx_competitions_status_dates
  on public.competitions(status, start_date desc);
