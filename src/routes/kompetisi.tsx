import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, FileDown, LoaderCircle, ShieldAlert, Trophy } from "lucide-react";
import { useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PageHeader } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { buildMatchDspPrintPayload, formatMatchEvent, formatMatchFormat, formatMatchStatus, groupStandingsByGroup } from "@/lib/competition-management";
import { exportMatchDspOfficialPdf } from "@/lib/dsp-pdf-export";
import { toast } from "sonner";
import { KnockoutBracket, type BracketMatch } from "@/components/competition/KnockoutBracket";
import { useDebounce } from "@/hooks/use-debounce";

const rpcClient = supabase as unknown as SupabaseClient;

type MatchCenterSearch = {
  competitionId?: string | undefined;
  matchId?: string | undefined;
};

export const Route = createFileRoute("/kompetisi")({
  validateSearch: (search: Record<string, unknown>): MatchCenterSearch => {
    const rawComp = search["competitionId"];
    const rawMatch = search["matchId"];
    return {
      competitionId: typeof rawComp === "string" ? rawComp : undefined,
      matchId: typeof rawMatch === "string" ? rawMatch : undefined,
    };
  },
  component: MatchCenter,
  head: () => ({ meta: [{ title: "Pusat Pertandingan & Klasemen - APSSI-BolaID" }] }),
});

function MatchCenter() {
  const search = Route.useSearch();
  const [selectedCompetitionId, setSelectedCompetitionId] = useState(search.competitionId ?? "");
  const [selectedMatchId, setSelectedMatchId] = useState(search.matchId ?? "");
  const [detailOpen, setDetailOpen] = useState(Boolean(search.matchId));
  const [matchFilterText, setMatchFilterText] = useState("");
  const debouncedMatchFilter = useDebounce(matchFilterText, 300);

  const competitions = useQuery({
    queryKey: ["public-competitions"],
    queryFn: async () => {
      const { data, error } = await rpcClient
        .from("competitions")
        .select("id,name,season,status,match_player_count,age_categories(code,name)")
        .in("status", ["registration_open", "ongoing", "completed"])
        .order("start_date", { ascending: false });
      if (error) throw error;
      const rows = data ?? [];
      return rows;
    },
  });

  const activeCompetitionId = selectedCompetitionId || (competitions.data?.[0]?.id as string | undefined) || "";

  const matches = useQuery({
    queryKey: ["public-competition-matches", activeCompetitionId],
    enabled: Boolean(activeCompetitionId),
    queryFn: async () => {
      const { data, error } = await rpcClient.rpc("get_competition_matches", { _competition_id: activeCompetitionId });
      if (error) throw error;
      return data ?? [] as any[];
    },
  });
  const bracketQuery = useQuery({
    queryKey: ["public-competition-bracket", activeCompetitionId],
    enabled: Boolean(activeCompetitionId),
    queryFn: async () => {
      const { data, error } = await rpcClient.rpc("get_competition_bracket", { _competition_id: activeCompetitionId });
      if (error) throw error;
      return (data ?? []) as BracketMatch[];
    },
  });

  const standings = useQuery({
    queryKey: ["public-competition-standings", activeCompetitionId],
    enabled: Boolean(activeCompetitionId),
    queryFn: async () => {
      const { data, error } = await rpcClient.rpc("get_competition_standings", { _competition_id: activeCompetitionId });
      if (error) throw error;
      return data ?? [] as any[];
    },
  });
  const topScorers = useQuery({
    queryKey: ["public-competition-top-scorers", activeCompetitionId],
    enabled: Boolean(activeCompetitionId),
    queryFn: async () => {
      const { data, error } = await rpcClient.rpc("get_competition_top_scorers", { _competition_id: activeCompetitionId, _limit: 10 });
      if (error) throw error;
      return data ?? [] as any[];
    },
  });
  const detail = useQuery({
    queryKey: ["public-match-detail", selectedMatchId],
    enabled: detailOpen && Boolean(selectedMatchId),
    queryFn: async () => {
      const { data, error } = await rpcClient.rpc("get_match_detail", { _match_id: selectedMatchId });
      if (error) throw error;
      return data as any;
    },
  });

  const groupedStandings = useMemo(() => groupStandingsByGroup(standings.data ?? []), [standings.data]);
  const filteredMatches = useMemo(() => {
    const needle = debouncedMatchFilter.trim().toLocaleLowerCase("id-ID");
    if (!needle) return matches.data ?? [];
    return (matches.data ?? []).filter((match: any) =>
      [match.home_team_name, match.away_team_name, match.round_name, match.venue]
        .some((value) => String(value ?? "").toLocaleLowerCase("id-ID").includes(needle))
    );
  }, [matches.data, debouncedMatchFilter]);
  const selectedCompetition = competitions.data?.find((row: any) => row.id === activeCompetitionId);
  const category = Array.isArray(selectedCompetition?.age_categories) ? selectedCompetition.age_categories[0] : selectedCompetition?.age_categories;

  return (
    <div>
      <PageHeader title="Pusat Pertandingan" subtitle="Jadwal, Hasil, DSP & Klasemen Turnamen" />
      <main className="space-y-4 px-4 py-5 sm:px-6">
        <section className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">Kompetisi aktif</p>
          {competitions.isPending ? <p className="flex items-center gap-2 text-sm"><LoaderCircle className="size-4 animate-spin" /> Memuat kompetisi...</p> : (
            <Select value={activeCompetitionId} onValueChange={setSelectedCompetitionId}>
              <SelectTrigger className="h-12 bg-card"><SelectValue placeholder="Pilih kompetisi" /></SelectTrigger>
              <SelectContent>{competitions.data?.map((row: any) => <SelectItem key={row.id} value={row.id}>{row.name} · {row.season}</SelectItem>)}</SelectContent>
            </Select>
          )}
          {selectedCompetition ? <div className="flex flex-wrap gap-2"><Badge variant="secondary">{category?.code ?? "Kategori"}</Badge><Badge variant="outline">{formatMatchFormat(selectedCompetition.match_player_count)}</Badge></div> : null}
        </section>

        <Tabs defaultValue="matches" className="w-full">
          <TabsList className="grid w-full grid-cols-4"><TabsTrigger value="matches">Jadwal &amp; Hasil</TabsTrigger><TabsTrigger value="standings">Klasemen</TabsTrigger><TabsTrigger value="scorers">Top Scorer</TabsTrigger><TabsTrigger value="bracket">Bagan Gugur</TabsTrigger></TabsList>
          <TabsContent value="matches" className="mt-4 space-y-3">
            <Input
              value={matchFilterText}
              onChange={(event) => setMatchFilterText(event.target.value)}
              placeholder="Cari nama tim, babak, atau venue"
              aria-label="Cari pertandingan"
              className="h-11"
            />
            {matches.isPending ? <p className="py-10 text-center text-sm text-muted-foreground">Memuat jadwal laga...</p> : matches.isError ? <p className="rounded-lg border border-destructive/20 p-4 text-sm text-destructive">Jadwal pertandingan belum tersedia.</p> : filteredMatches.length ? filteredMatches.map((match: any) => (
              <article key={match.match_id} className="rounded-lg border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div><Badge variant="outline" className="text-[10px]">{match.round_name}</Badge><p className="mt-2 text-xs text-muted-foreground"><CalendarDays className="mr-1 inline size-3" />{new Date(match.match_date).toLocaleString("id-ID", { dateStyle:"medium", timeStyle:"short" })}</p></div>
                  <Badge>{formatMatchStatus(match.status)}</Badge>
                </div>
                <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center"><div className="font-semibold">{match.home_team_name}</div><div className="min-w-16 rounded-md bg-muted px-3 py-2 font-black text-lg">{match.status === "completed" ? `${match.home_score ?? 0} - ${match.away_score ?? 0}` : "vs"}</div><div className="font-semibold">{match.away_team_name}</div></div>
                {match.venue ? <p className="mt-3 text-center text-xs text-muted-foreground">Venue: {match.venue}</p> : null}
                <Button type="button" size="sm" variant="outline" className="mt-3 w-full" onClick={() => { setSelectedMatchId(match.match_id); setDetailOpen(true); }}>Detail Laga (DSP)</Button>
              </article>
            )) : <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{matches.data?.length ? "Pertandingan tidak ditemukan." : "Belum ada jadwal pertandingan."}</div>}
          </TabsContent>
          <TabsContent value="standings" className="mt-4">
            {standings.isPending ? <p className="py-10 text-center text-sm text-muted-foreground">Memuat klasemen...</p> : Object.keys(groupedStandings).length ? Object.entries(groupedStandings).map(([groupTitle, rows]) => (
              <section key={groupTitle} className="space-y-2">
                <div className="flex items-center gap-2"><Badge variant="outline" className="text-xs font-bold uppercase">{groupTitle}</Badge><span className="text-xs text-muted-foreground">({rows.length} Tim)</span></div>
                <div className="overflow-x-auto rounded-lg border bg-card"><Table><TableHeader><TableRow><TableHead className="w-10">#</TableHead><TableHead>Klub</TableHead><TableHead className="text-center">P</TableHead><TableHead className="text-center">W</TableHead><TableHead className="text-center">D</TableHead><TableHead className="text-center">L</TableHead><TableHead className="text-center">GF</TableHead><TableHead className="text-center">GA</TableHead><TableHead className="text-center">GD</TableHead><TableHead className="text-center font-bold">Pts</TableHead></TableRow></TableHeader><TableBody>{rows.map((row: any, index: number) => <TableRow key={row.competition_team_id}><TableCell className="font-semibold text-muted-foreground">{index + 1}</TableCell><TableCell><p className="font-semibold">{row.team_name}</p><p className="text-[10px] text-muted-foreground">{row.org_name}</p></TableCell><TableCell className="text-center">{row.played}</TableCell><TableCell className="text-center">{row.won}</TableCell><TableCell className="text-center">{row.drawn}</TableCell><TableCell className="text-center">{row.lost}</TableCell><TableCell className="text-center">{row.goals_for}</TableCell><TableCell className="text-center">{row.goals_against}</TableCell><TableCell className="text-center font-medium">{row.goal_difference > 0 ? `+${row.goal_difference}` : row.goal_difference}</TableCell><TableCell className="text-center font-bold text-primary">{row.points}</TableCell></TableRow>)}</TableBody></Table></div>
              </section>
            )) : <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Klasemen belum tersedia.</div>}
          </TabsContent>
          <TabsContent value="bracket" className="mt-4">
            {bracketQuery.isPending ? <p className="py-10 text-center text-sm text-muted-foreground">Memuat bagan fase gugur...</p> : <KnockoutBracket bracketMatches={bracketQuery.data ?? []} onSelectMatch={(matchId) => { setSelectedMatchId(matchId); setDetailOpen(true); }} />}
          </TabsContent>
          <TabsContent value="scorers" className="mt-4">
            {topScorers.isPending ? <p className="py-10 text-center text-sm text-muted-foreground">Memuat pencetak gol...</p> : topScorers.data?.length ? (
              <ul className="space-y-2">{topScorers.data.map((row:any,index:number) => <li key={row.roster_id} className="flex items-center justify-between rounded-lg border bg-card p-3"><div className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded bg-primary/10 text-sm font-bold text-primary">{index+1}</span><div><p className="font-semibold">{row.player_name}</p><p className="text-xs text-muted-foreground">#{row.jersey_number} · {row.team_name}</p></div></div><Badge><Trophy className="mr-1 size-3" />{row.goals_count}</Badge></li>)}</ul>
            ) : <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Belum ada pencetak gol.</div>}
          </TabsContent>
        </Tabs>
      </main>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader><DialogTitle>Detail Pertandingan</DialogTitle><DialogDescription>Susunan pemain dan linimasa kejadian.</DialogDescription></DialogHeader>
          {detail.isPending ? <p className="py-8 text-center text-sm text-muted-foreground"><LoaderCircle className="mx-auto size-5 animate-spin" /> Memuat detail...</p> : detail.data ? (
            <div className="space-y-4">
              <div className="rounded-lg bg-muted/40 p-3 text-center"><p className="text-xs text-muted-foreground">{detail.data.match.round_name}</p><p className="mt-1 font-bold">{detail.data.match.home_team_name} {detail.data.match.status === "completed" ? `${detail.data.match.home_score ?? 0}-${detail.data.match.away_score ?? 0}` : "vs"} {detail.data.match.away_team_name}</p></div>
              {(["home","away"] as const).map((side) => {
                const lineup = detail.data[`${side}_lineup`] ?? [];
                const teamName = detail.data.match[`${side}_team_name`];
                return <section key={side} className="space-y-2"><p className="font-semibold">{teamName}</p>{lineup.length ? <div className="grid gap-2 sm:grid-cols-2">{lineup.map((player:any) => <div key={player.id} className="rounded-lg border p-2 text-xs"><span className="mr-2 font-bold">#{player.jersey_number}</span>{player.player_name}<div className="mt-1 text-muted-foreground">{player.position} · {player.is_starter ? "Starter" : "Cadangan"}{player.is_captain ? " · Kapten" : ""}</div></div>)}</div> : <p className="text-xs text-muted-foreground">DSP belum diserahkan.</p>}</section>;
              })}
              <section><p className="font-semibold">Linimasa</p>{detail.data.events?.length ? <ul className="mt-2 space-y-2">{detail.data.events.map((event:any) => <li key={event.id} className="rounded bg-muted/40 p-2 text-xs"><strong>{event.minute}'</strong> · #{event.jersey_number} {event.player_name}{event.notes ? ` (${event.notes})` : ""} · {formatMatchEvent(event.event_type)}</li>)}</ul> : <p className="mt-2 text-xs text-muted-foreground">Belum ada kejadian tercatat.</p>}</section>
            </div>
          ) : <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground"><ShieldAlert className="mx-auto mb-2 size-5" />Detail tidak tersedia.</p>}
          <DialogFooter>
            <div className="flex w-full flex-wrap gap-2">
              {detail.data ? (["home", "away"] as const).map((side) => {
                const teamId = detail.data.match[`${side}_team_id`];
                const teamName = detail.data.match[`${side}_team_name`];
                return (
                  <Button
                    key={side}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      const { data: payload, error } = await rpcClient.rpc("get_match_dsp_print_data", {
                        _match_id: selectedMatchId,
                        _competition_team_id: teamId,
                      });
                      if (error || !payload) {
                        toast.error("Data DSP belum lengkap untuk dicetak.");
                        return;
                      }
                      await exportMatchDspOfficialPdf(buildMatchDspPrintPayload(payload, teamId) as any);
                    }}
                  >
                    <FileDown className="mr-1 size-4" />Unduh DSP {teamName}
                  </Button>
                );
              }) : null}
              <Button type="button" variant="outline" onClick={() => setDetailOpen(false)}>Tutup</Button>
            </div>
          </DialogFooter>
        </DialogContent>
</Dialog>
    </div>
  );
}
