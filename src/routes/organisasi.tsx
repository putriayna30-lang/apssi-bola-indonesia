import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Building2, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { orgKindLabel } from "@/lib/labels";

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
  loader: ({ context }) => context.queryClient.ensureQueryData(orgsQuery),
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
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
