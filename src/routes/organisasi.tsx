import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Building2, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { orgKindLabel } from "@/lib/labels";

const teamsQuery = queryOptions({
  queryKey: ["public-active-teams"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("teams")
      .select("id,organization_id,name,gender,age_categories(code,name),player_registrations(status)")
      .eq("is_active", true)
      .order("name");
    if (error) throw error;
    return data ?? [];
  },
});

const orgsQuery = queryOptions({
  queryKey: ["organizations"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("organizations")
      .select("id,name,kind,regency,description")
      .order("name");
    if (error) throw error;
    return data;
  },
});

export const Route = createFileRoute("/organisasi")({
  loader: ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(orgsQuery),
    context.queryClient.ensureQueryData(teamsQuery),
  ]),
  head: () => ({
    meta: [
      { title: "Direktori Organisasi — APSSI-BolaID" },
      { name: "description", content: "Direktori organisasi sepakbola di Sulawesi Selatan: PSSI, APSSI, SSB, klub, dan akademi." },
      { property: "og:title", content: "Direktori Organisasi Sepakbola Sulsel" },
      { property: "og:description", content: "PSSI, APSSI, SSB, klub, dan akademi di Sulawesi Selatan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Orgs,
});

function Orgs() {
  const { data } = useSuspenseQuery(orgsQuery);
  const { data: teams } = useSuspenseQuery(teamsQuery);
  return (
    <div>
      <PageHeader title="Organisasi" subtitle="Direktori publik Sulawesi Selatan" />
      <ul className="space-y-3 px-5 pt-5">
        {data.map((o) => (
          <li key={o.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl bg-card p-4 shadow-card">
            <span className="grid size-11 place-items-center rounded-xl bg-secondary text-accent">
              <Building2 className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wide text-accent">{orgKindLabel[o.kind] ?? o.kind}</span>
              <p className="font-semibold leading-snug">{o.name}</p>
              {o.regency ? (
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="size-3.5" aria-hidden /> {o.regency}
                </p>
              ) : null}
              {o.description ? <p className="mt-2 text-sm text-muted-foreground">{o.description}</p> : null}
              {["club", "ssb", "academy"].includes(o.kind) ? (
                <div className="mt-3 border-t pt-3">
                  <p className="text-xs font-bold uppercase text-accent">Tim &amp; Kategori Umur</p>
                  {teams.filter((team) => team.organization_id === o.id).length === 0 ? (
                    <p className="mt-1 text-xs text-muted-foreground">Belum ada tim aktif.</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {teams.filter((team) => team.organization_id === o.id).map((team) => {
                        const rosterCount = team.player_registrations?.filter((registration) => registration.status === "approved").length ?? 0;
                        return (
                          <li key={team.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs">
                            <span><strong>{team.age_categories?.code}</strong> · {team.name}</span>
                            <span className="shrink-0 font-semibold text-muted-foreground">{rosterCount} pemain</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
