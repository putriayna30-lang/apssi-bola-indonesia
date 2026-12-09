import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Award, Building2, GraduationCap, MapPin, Search, Trophy } from "lucide-react";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { orgKindLabel } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCoachLicenseLabel } from "@/lib/coach-management";
import { useDebounce } from "@/hooks/use-debounce";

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
  const [activeDirectoryTab, setActiveDirectoryTab] = useState<"orgs" | "coaches">("orgs");
  const [coachRegencyFilter, setCoachRegencyFilter] = useState("all");
  const [coachLicenseFilter, setCoachLicenseFilter] = useState("all");
  const [coachSearch, setCoachSearch] = useState("");
  const debouncedCoachSearch = useDebounce(coachSearch, 350);

  const publicCoaches = useQuery({
    queryKey: ["public-coaches-directory", coachRegencyFilter, coachLicenseFilter, debouncedCoachSearch],
    queryFn: async () => {
      const { data: coaches, error } = await rpcClient.rpc("get_public_coaches_directory", {
        _regency: coachRegencyFilter === "all" ? null : coachRegencyFilter,
        _license_level: coachLicenseFilter === "all" ? null : coachLicenseFilter,
        _search: debouncedCoachSearch.trim() || null,
        _limit: 50,
      });
      if (error) throw error;
      return coaches ?? [];
    },
  });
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
      <div className="px-5 pt-4">
        <Link to="/kompetisi" className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"><Trophy className="size-4" /> Buka Pusat Pertandingan &amp; Klasemen</Link>
      </div>
      <div className="px-5 pt-5">
        <div className="grid grid-cols-2 rounded-lg bg-muted p-1 text-xs" role="tablist" aria-label="Direktori publik">
          <button type="button" role="tab" aria-selected={activeDirectoryTab === "orgs"} onClick={() => setActiveDirectoryTab("orgs")} className={`rounded-md px-3 py-2 font-semibold ${activeDirectoryTab === "orgs" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
            Klub, SSB &amp; Asosiasi
          </button>
          <button type="button" role="tab" aria-selected={activeDirectoryTab === "coaches"} onClick={() => setActiveDirectoryTab("coaches")} className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 font-semibold ${activeDirectoryTab === "coaches" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
            <GraduationCap className="size-3.5" aria-hidden /> Pelatih Berlisensi APSSI
          </button>
        </div>
      </div>

      {activeDirectoryTab === "coaches" ? (
        <section className="space-y-4 px-5 pt-5" aria-label="Direktori pelatih berlisensi">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={coachSearch} onChange={(event) => setCoachSearch(event.target.value)} placeholder="Nama atau nomor KTA" className="h-11 pl-9" /></div>
            <Select value={coachRegencyFilter} onValueChange={setCoachRegencyFilter}><SelectTrigger className="h-11"><SelectValue placeholder="Kab/Kota" /></SelectTrigger><SelectContent><SelectItem value="all">Semua Kab/Kota</SelectItem>{Array.from(new Set(data.map((org) => org.regency).filter(Boolean))).sort().map((regency) => <SelectItem key={regency as string} value={regency as string}>{regency as string}</SelectItem>)}</SelectContent></Select>
            <Select value={coachLicenseFilter} onValueChange={setCoachLicenseFilter}><SelectTrigger className="h-11"><SelectValue placeholder="Lisensi" /></SelectTrigger><SelectContent><SelectItem value="all">Semua Lisensi</SelectItem>{["d_national","c_afc_pssi","b_afc_pssi","a_afc_pssi","pro_afc","gk_level_1","gk_level_2","fitness_level_1"].map((level) => <SelectItem key={level} value={level}>{formatCoachLicenseLabel(level)}</SelectItem>)}</SelectContent></Select>
          </div>
          {publicCoaches.isPending ? <p className="py-10 text-center text-sm text-muted-foreground">Memuat direktori pelatih...</p> : publicCoaches.isError ? <p className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">Direktori pelatih belum dapat dimuat.</p> : publicCoaches.data?.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {publicCoaches.data.map((coach: any) => (
                <article key={coach.coach_id} className="rounded-xl border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><p className="truncate font-bold">{coach.full_name}</p><p className="mt-0.5 text-xs text-muted-foreground"><MapPin className="mr-1 inline size-3" aria-hidden />{coach.regency ?? "Sulawesi Selatan"}</p></div>
                    <Badge className="shrink-0 bg-primary/10 text-[10px] text-primary hover:bg-primary/10"><Award className="mr-1 size-3" aria-hidden />{coach.apssi_kta_number ?? "KTA"}</Badge>
                  </div>
                  <Badge variant="outline" className="mt-3 border-amber-400/50 text-[10px] text-amber-800 dark:text-amber-300">{formatCoachLicenseLabel(coach.highest_license)}</Badge>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs"><p><span className="text-muted-foreground">Spesialisasi:</span> <strong>{coach.specialization}</strong></p><p><span className="text-muted-foreground">Pengalaman:</span> <strong>{coach.years_of_experience} tahun</strong></p></div>
                  {coach.coaching_philosophy ? <p className="mt-3 border-t pt-3 text-xs leading-relaxed text-muted-foreground">&quot;{coach.coaching_philosophy}&quot;</p> : null}
                </article>
              ))}
            </div>
          ) : <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Belum ada pelatih yang sesuai filter.</p>}
        </section>
      ) : (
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
                        const category = Array.isArray(team.age_categories) ? team.age_categories[0] : team.age_categories;
                        return (
                          <li key={team.id}>
                            <button
                              type="button"
                              className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-left text-xs hover:bg-muted"
                              onClick={() => setSelectedTeam({ id: team.id, name: team.name, categoryCode: category?.code ?? "Kategori" })}
                            >
                              <span><strong>{category?.code}</strong> · {team.name}</span>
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
      )}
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
