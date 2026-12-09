import { CalendarDays, FileDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatKnockoutRoundName } from "@/lib/disciplinary-engine";

export interface BracketMatch {
  match_id: string;
  match_number: number;
  round_name: string;
  knockout_round: string | null;
  bracket_order?: number | null;
  next_match_id?: string | null;
  match_date: string;
  venue?: string | null;
  status: "scheduled" | "in_progress" | "completed" | "postponed" | "cancelled";
  home_team_id?: string | null;
  home_team_name: string;
  home_score?: number | null;
  penalty_home_score?: number | null;
  away_team_id?: string | null;
  away_team_name: string;
  away_score?: number | null;
  penalty_away_score?: number | null;
  winner_team_id?: string | null;
}

const roundOrder = ["round_of_16", "quarterfinal", "semifinal", "third_place", "final"];

function statusLabel(status: BracketMatch["status"]): string {
  if (status === "completed") return "Selesai";
  if (status === "in_progress") return "Berlangsung";
  if (status === "postponed") return "Ditunda";
  if (status === "cancelled") return "Dibatalkan";
  return "Dijadwalkan";
}

export function KnockoutBracket({ bracketMatches, onSelectMatch }: { bracketMatches: BracketMatch[]; onSelectMatch?: (matchId: string) => void }) {
  const rounds = roundOrder
    .map((round) => ({ round, matches: bracketMatches.filter((match) => match.knockout_round === round).sort((a, b) => (a.bracket_order ?? 99) - (b.bracket_order ?? 99)) }))
    .filter((group) => group.matches.length > 0);

  if (rounds.length === 0) {
    return <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Belum ada laga fase gugur yang dijadwalkan.</div>;
  }

  return (
    <div className="overflow-x-auto pb-3 no-scrollbar">
      <div className="flex min-w-max items-start gap-5 px-1">
        {rounds.map(({ round, matches }) => (
          <section key={round} className="w-72 shrink-0 space-y-3" aria-label={formatKnockoutRoundName(round)}>
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-bold">{formatKnockoutRoundName(round)}</h3>
              <Badge variant="outline" className="text-[10px]">{matches.length} laga</Badge>
            </div>
            <div className="space-y-4">
              {matches.map((match) => (
                <article key={match.match_id} className="rounded-lg border bg-card p-3 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold">Laga #{match.match_number}</p>
                      <p className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground"><CalendarDays className="size-3" />{new Date(match.match_date).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}</p>
                    </div>
                    <Badge variant={match.status === "completed" ? "default" : "outline"} className="text-[9px]">{statusLabel(match.status)}</Badge>
                  </div>
                  {match.venue ? <p className="mt-2 text-[10px] text-muted-foreground">{match.venue}</p> : null}
                  <div className="mt-3 divide-y rounded-md border">
                    {[{ teamId: match.home_team_id, name: match.home_team_name, score: match.home_score, penalty: match.penalty_home_score }, { teamId: match.away_team_id, name: match.away_team_name, score: match.away_score, penalty: match.penalty_away_score }].map((team) => (
                      <div key={team.teamId ?? team.name} className={`flex items-center justify-between gap-2 px-3 py-2 ${match.winner_team_id === team.teamId ? "font-bold text-primary" : "text-foreground"}`}>
                        <span className="min-w-0 truncate text-xs">{team.name}</span>
                        <span className="flex shrink-0 items-center gap-1 font-mono text-sm">
                          {team.score ?? 0}
                          {team.penalty !== null && team.penalty !== undefined ? <span className="text-[10px] text-muted-foreground">(P {team.penalty})</span> : null}
                        </span>
                      </div>
                    ))}
                  </div>
                  <Button type="button" variant="outline" size="sm" className="mt-3 h-8 w-full gap-1.5 text-xs" onClick={() => onSelectMatch?.(match.match_id)}>
                    <FileDown className="size-3.5" /> Lihat DSP / Match Center
                  </Button>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
