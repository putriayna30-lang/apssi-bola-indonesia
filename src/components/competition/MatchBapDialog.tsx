import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileDown, LoaderCircle, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { exportBapToPdf } from "@/lib/bap-pdf-export";
import type { MatchBapData, PitchCondition, WeatherCondition } from "@/lib/match-report-management";

interface MatchBapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  matchId: string | null;
  onSuccess?: () => void;
  canFinalize?: boolean;
}

const rpcClient = supabase as unknown as SupabaseClient;
const pitchConditions: PitchCondition[] = ["Sangat Baik", "Baik", "Cukup", "Buruk / Becek"];
const weatherConditions: WeatherCondition[] = ["Cerah", "Mendung", "Hujan Ringan", "Hujan Lebat"];
const eventLabels: Record<string, string> = {
  goal: "Gol",
  penalty_goal: "Gol penalti",
  own_goal: "Gol bunuh diri",
  yellow_card: "Kartu kuning",
  red_card: "Kartu merah",
};

export function MatchBapDialog({ open, onOpenChange, matchId, onSuccess, canFinalize = true }: MatchBapDialogProps) {
  const queryClient = useQueryClient();
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [pitch, setPitch] = useState<PitchCondition>("Baik");
  const [weather, setWeather] = useState<WeatherCondition>("Cerah");
  const [homeFairPlay, setHomeFairPlay] = useState(10);
  const [awayFairPlay, setAwayFairPlay] = useState(10);
  const [incidents, setIncidents] = useState("");
  const [refereeNotes, setRefereeNotes] = useState("");
  const [commissionerNotes, setCommissionerNotes] = useState("");
  const [homeScore, setHomeScore] = useState("0");
  const [awayScore, setAwayScore] = useState("0");

  const bapData = useQuery({
    queryKey: ["match-bap-data", matchId],
    enabled: open && Boolean(matchId),
    queryFn: async () => {
      const { data, error } = await rpcClient.rpc("get_match_bap_data", { _match_id: matchId });
      if (error) throw error;
      return data as MatchBapData | null;
    },
  });

  const locked = bapData.data?.report.status === "locked";

  useEffect(() => {
    const data = bapData.data;
    if (!data) return;
    const report = data.report;
    setPitch(report.pitch_condition ?? "Baik");
    setWeather(report.weather_condition ?? "Cerah");
    setHomeFairPlay(report.home_fair_play_score ?? 10);
    setAwayFairPlay(report.away_fair_play_score ?? 10);
    setIncidents(report.special_incidents ?? "");
    setRefereeNotes(report.referee_notes ?? "");
    setCommissionerNotes(report.commissioner_notes ?? "");
    setHomeScore(String(data.match.home_score ?? 0));
    setAwayScore(String(data.match.away_score ?? 0));
  }, [bapData.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!matchId) throw new Error("Pertandingan belum dipilih.");
      const { error } = await rpcClient.rpc("save_match_report", {
        _match_id: matchId,
        _pitch_condition: pitch,
        _weather_condition: weather,
        _home_fair_play_score: homeFairPlay,
        _away_fair_play_score: awayFairPlay,
        _special_incidents: incidents.trim() || null,
        _referee_notes: refereeNotes.trim() || null,
        _commissioner_notes: commissionerNotes.trim() || null,
        _best_player_roster_id: null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Draf laporan pertandingan tersimpan.");
      void queryClient.invalidateQueries({ queryKey: ["match-bap-data", matchId] });
      onSuccess?.();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Laporan gagal disimpan."),
  });

  const finalizeMutation = useMutation({
    mutationFn: async () => {
      if (!matchId) throw new Error("Pertandingan belum dipilih.");
      const parsedHomeScore = Number(homeScore);
      const parsedAwayScore = Number(awayScore);
      if (!Number.isInteger(parsedHomeScore) || !Number.isInteger(parsedAwayScore) || parsedHomeScore < 0 || parsedAwayScore < 0) {
        throw new Error("Skor pertandingan harus berupa bilangan bulat nol atau lebih.");
      }
      await saveMutation.mutateAsync();
      const { error } = await rpcClient.rpc("lock_and_finalize_match_report", {
        _match_id: matchId,
        _home_score: parsedHomeScore,
        _away_score: parsedAwayScore,
        _penalty_home: null,
        _penalty_away: null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("BAP dikunci dan pertandingan difinalisasi.");
      void queryClient.invalidateQueries({ queryKey: ["match-bap-data", matchId] });
      onSuccess?.();
      onOpenChange(false);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Finalisasi BAP gagal."),
  });

  async function downloadPdf() {
    if (!bapData.data) return;
    try {
      await exportBapToPdf(bapData.data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "PDF BAP gagal dibuat.");
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92dvh] w-[calc(100%-1rem)] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle>Berita Acara Pertandingan</DialogTitle>
              {locked ? <Badge className="bg-emerald-600 text-white">Sah &amp; Terkunci</Badge> : null}
            </div>
            <DialogDescription>Isi laporan lapangan untuk pertandingan yang ditugaskan kepada Anda.</DialogDescription>
          </DialogHeader>

          {bapData.isPending ? (
            <div className="flex min-h-40 items-center justify-center"><LoaderCircle className="size-6 animate-spin text-primary" /></div>
          ) : bapData.isError ? (
            <Alert variant="destructive"><AlertTitle>Data BAP gagal dimuat</AlertTitle><AlertDescription>{bapData.error.message}</AlertDescription></Alert>
          ) : !bapData.data ? (
            <Alert><AlertTitle>Pertandingan tidak ditemukan</AlertTitle><AlertDescription>Data pertandingan tidak tersedia atau akses Anda tidak diizinkan.</AlertDescription></Alert>
          ) : (
            <div className="space-y-5">
              <section className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-semibold text-muted-foreground">{bapData.data.match.competition_name} · #{bapData.data.match.match_number} · {bapData.data.match.round_name}</p>
                <p className="mt-1 text-base font-bold">{bapData.data.match.home_team_name} <span className="text-muted-foreground">vs</span> {bapData.data.match.away_team_name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{new Date(bapData.data.match.match_date).toLocaleString("id-ID")}{bapData.data.match.venue ? ` · ${bapData.data.match.venue}` : ""}</p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold">Perangkat Pertandingan</h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    ["Wasit", bapData.data.officials.referee_name],
                    ["Hakim Garis 1", bapData.data.officials.ar1_name],
                    ["Hakim Garis 2", bapData.data.officials.ar2_name],
                    ["Wasit Cadangan", bapData.data.officials.fourth_official_name],
                    ["Pengawas", bapData.data.officials.commissioner_name],
                  ].map(([label, name]) => <div key={label} className="flex justify-between gap-2 rounded-md border px-3 py-2 text-xs"><span className="text-muted-foreground">{label}</span><span className="text-right font-medium">{name}</span></div>)}
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold">Gol &amp; Kartu</h3>
                {bapData.data.events.filter((event) => eventLabels[event.event_type]).length ? (
                  <div className="divide-y rounded-md border">
                    {bapData.data.events.filter((event) => eventLabels[event.event_type]).map((event) => (
                      <div key={event.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                        <span className="font-semibold">{event.minute}&apos; · {eventLabels[event.event_type]}</span>
                        <span className="text-right text-muted-foreground">{event.player_name} · {event.team_name}</span>
                      </div>
                    ))}
                  </div>
                ) : <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">Belum ada gol atau kartu yang tercatat.</p>}
              </section>

              <section className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label>Kondisi Lapangan</Label><Select value={pitch} onValueChange={(value) => setPitch(value as PitchCondition)} disabled={locked}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{pitchConditions.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label>Kondisi Cuaca</Label><Select value={weather} onValueChange={(value) => setWeather(value as WeatherCondition)} disabled={locked}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{weatherConditions.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-3"><Label>Fair Play {bapData.data.match.home_team_name}: {homeFairPlay}/10</Label><Slider min={1} max={10} step={1} value={[homeFairPlay]} onValueChange={(values) => setHomeFairPlay(values[0] ?? 1)} disabled={locked} /></div>
                <div className="space-y-3"><Label>Fair Play {bapData.data.match.away_team_name}: {awayFairPlay}/10</Label><Slider min={1} max={10} step={1} value={[awayFairPlay]} onValueChange={(values) => setAwayFairPlay(values[0] ?? 1)} disabled={locked} /></div>
                <div className="space-y-2 sm:col-span-2"><Label>Insiden Khusus</Label><Textarea value={incidents} onChange={(event) => setIncidents(event.target.value)} readOnly={locked} /></div>
                <div className="space-y-2"><Label>Catatan Wasit</Label><Textarea value={refereeNotes} onChange={(event) => setRefereeNotes(event.target.value)} readOnly={locked} /></div>
                <div className="space-y-2"><Label>Catatan Pengawas Pertandingan</Label><Textarea value={commissionerNotes} onChange={(event) => setCommissionerNotes(event.target.value)} readOnly={locked} /></div>
              </section>

              {canFinalize && !locked ? (
                <section className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
                  <p className="text-xs font-semibold text-muted-foreground sm:col-span-2">Skor akhir untuk pengesahan</p>
                  <div className="space-y-1.5"><Label>{bapData.data.match.home_team_name}</Label><Input type="number" min={0} step={1} value={homeScore} onChange={(event) => setHomeScore(event.target.value)} /></div>
                  <div className="space-y-1.5"><Label>{bapData.data.match.away_team_name}</Label><Input type="number" min={0} step={1} value={awayScore} onChange={(event) => setAwayScore(event.target.value)} /></div>
                </section>
              ) : null}

              <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                <Button variant="outline" className="gap-2" onClick={() => void downloadPdf()}><FileDown className="size-4" />Unduh BAP Resmi (PDF)</Button>
                {!locked ? <Button variant="outline" className="gap-2" disabled={saveMutation.isPending || finalizeMutation.isPending} onClick={() => saveMutation.mutate()}><Save className="size-4" />Simpan Draf BAP</Button> : null}
                {canFinalize && !locked ? <Button className="gap-2" disabled={saveMutation.isPending || finalizeMutation.isPending} onClick={() => setConfirmFinalize(true)}><ShieldCheck className="size-4" />Kunci &amp; Sahkan BAP</Button> : null}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmFinalize} onOpenChange={setConfirmFinalize}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Kunci dan sahkan BAP?</AlertDialogTitle>
            <AlertDialogDescription>Skor pertandingan akan difinalisasi dan BAP tidak dapat diubah setelah dikunci.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={() => finalizeMutation.mutate()}>Kunci &amp; Sahkan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}