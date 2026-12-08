import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, ChevronRight, LoaderCircle } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";

const rpcClient = supabase as unknown as SupabaseClient;

const managedOrganizationsQuery = {
  queryKey: ["my-managed-organizations"],
  queryFn: async () => {
    const { data, error } = await rpcClient.rpc("get_my_managed_organizations");
    if (error) throw error;
    return (data ?? []) as Array<{ id: string; name: string; kind: string; position: string | null }>;
  },
};

export const Route = createFileRoute("/_authenticated/klub/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(managedOrganizationsQuery),
  head: () => ({ meta: [{ title: "Portal Klub — APSSI-BolaID" }] }),
  component: ClubPortalIndex,
});

function ClubPortalIndex() {
  const { data: organizations } = useSuspenseQuery(managedOrganizationsQuery);
  const queues = useQuery({
    queryKey: ["club-queue-counts", organizations.map((organization) => organization.id)],
    enabled: organizations.length > 0,
    queryFn: async () => Promise.all(organizations.map(async (organization) => {
      const { data, error } = await rpcClient.rpc("get_club_registration_counts", { _organization_id: organization.id });
      if (error) throw error;
      const counts = (data ?? []) as Array<{ pending_count: number }>;
      return { organizationId: organization.id, pending: counts[0]?.pending_count ?? 0 };
    })),
  });

  return (
    <div>
      <PageHeader title="Portal Klub" subtitle="Pengelolaan tim dan registrasi pemain" />
      <div className="space-y-3 px-5 py-5">
        {organizations.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center">
            <Building2 className="mx-auto size-8 text-muted-foreground" aria-hidden />
            <p className="mt-3 text-sm font-semibold">Anda belum terdaftar sebagai pengurus klub/SSB</p>
          </div>
        ) : organizations.map((organization) => {
          const pending = queues.data?.find((queue) => queue.organizationId === organization.id)?.pending;
          return (
            <Link
              key={organization.id}
              to="/klub/$orgId"
              params={{ orgId: organization.id }}
              search={{ status: "pending" }}
              className="flex min-h-20 items-center gap-3 rounded-lg border bg-card p-4 transition-colors hover:bg-muted/60"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                <Building2 className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{organization.name}</span>
                <span className="block text-xs text-muted-foreground">{organization.kind} · {organization.position ?? "Pengurus"}</span>
                {pending !== undefined ? <span className="mt-1 block text-xs font-medium text-primary">{pending} pendaftaran menunggu</span> : null}
              </span>
              {queues.isPending ? <LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-hidden /> : <ChevronRight className="size-5 text-muted-foreground" aria-hidden />}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
