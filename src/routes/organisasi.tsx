import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Building2, MapPin } from "lucide-react";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { orgKindLabel } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const rpcClient = supabase as unknown as SupabaseClient;

const teamsQuery = queryOptions({
  queryKey: ["public-active-teams"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("teams")
      .select("id,organization_id,name,gender,age_categories(code,name)")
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
  const [selectedTeam, setSelectedTeam] = useState<{ id: string; name: string; categoryCode: string } | null>(null);
  const roster = useQuery({
    queryKey: ["team-roster", selectedTeam?.id],
    enabled: Boolean(selectedTeam),
    queryFn: async () => {
      const { data: rows, error } = await rpcClient.rpc("get_public_team_roster", { _team_id: selectedTeam!.id });
      if (error) throw error;
      return (rows ?? []) as Array<{
        jersey_number: number | null;
        position: string | null;
        display_name: string;
        is_loan?: boolean;
        loan_end_date?: string | null;
      }>;
    },
  });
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
                        return (
                          <li key={team.id}>
                            <button
                              type="button"
                              className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-left text-xs hover:bg-muted"
                              onClick={() => setSelectedTeam({ id: team.id, name: team.name, categoryCode: team.age_categories?.code ?? "Kategori" })}
                            >
                              <span><strong>{team.age_categories?.code}</strong> · {team.name}</span>
                              <span className="shrink-0 font-semibold text-primary">Lihat roster</span>
                            </button>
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
      <Dialog open={Boolean(selectedTeam)} onOpenChange={(open) => { if (!open) setSelectedTeam(null); }}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Roster {selectedTeam?.name} · {selectedTeam?.categoryCode}</DialogTitle>
            <DialogDescription>Daftar pemain yang telah disetujui untuk tim ini.</DialogDescription>
          </DialogHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b text-xs text-muted-foreground"><th className="py-2 pr-3">No</th><th className="py-2 pr-3">Pemain</th><th className="py-2">Posisi</th></tr></thead>
              <tbody>
                {roster.isPending ? (
                  <tr><td colSpan={3} className="py-8 text-center text-muted-foreground">Memuat roster...</td></tr>
                ) : roster.isError ? (
                  <tr><td colSpan={3} className="py-8 text-center text-destructive">Roster belum dapat dimuat.</td></tr>
                ) : roster.data?.length === 0 ? (
                  <tr><td colSpan={3} className="py-8 text-center text-muted-foreground">Belum ada pemain terdaftar.</td></tr>
                ) : roster.data?.map((row, index) => (
                  <tr key={`${row.jersey_number}-${index}`} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-mono">{row.jersey_number ?? "-"}</td>
                    <td className="py-2 pr-3 font-medium">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{row.display_name}</span>
                        {row.is_loan ? (
                          <Badge variant="secondary" className="border-orange-300 bg-orange-100 text-[10px] text-orange-900 hover:bg-orange-100">
                            Pinjaman
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-2">{row.position ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">Nama atlet di bawah 18 tahun disamarkan sesuai kebijakan perlindungan anak.</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
