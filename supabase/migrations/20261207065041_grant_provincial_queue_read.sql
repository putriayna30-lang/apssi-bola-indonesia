create policy "governance approval delegated admin read"
on public.governance_approvals
for select to authenticated
using (public.can_access_identity_approval(id));
