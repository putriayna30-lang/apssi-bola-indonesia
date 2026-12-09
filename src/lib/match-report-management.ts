export type MatchReportStatus = "draft" | "submitted" | "verified" | "locked";
export type PitchCondition = "Sangat Baik" | "Baik" | "Cukup" | "Buruk / Becek";
export type WeatherCondition = "Cerah" | "Mendung" | "Hujan Ringan" | "Hujan Lebat";

export interface MatchBapData {
  match: {
    id: string;
    match_number: number;
    round_name: string;
    match_date: string;
    venue: string | null;
    status: string;
    home_score: number | null;
    away_score: number | null;
    penalty_home_score: number | null;
    penalty_away_score: number | null;
    competition_name: string;
    competition_id?: string;
    season: string;
    age_category: string;
    format: string;
    home_team_name: string;
    home_org_name: string;
    away_team_name: string;
    away_org_name: string;
  };
  report: {
    id?: string;
    report_number?: string;
    pitch_condition?: PitchCondition;
    weather_condition?: WeatherCondition;
    home_fair_play_score?: number;
    away_fair_play_score?: number;
    special_incidents?: string | null;
    referee_notes?: string | null;
    commissioner_notes?: string | null;
    status?: MatchReportStatus;
    submitted_at?: string | null;
    locked_at?: string | null;
    best_player_name?: string | null;
  };
  officials: {
    referee_name: string;
    referee_reg_num: string;
    ar1_name: string;
    ar2_name: string;
    fourth_official_name: string;
    commissioner_name: string;
  };
  events: Array<{
    id: string;
    event_type: "goal" | "yellow_card" | "red_card" | "substitution" | "penalty_goal" | "own_goal" | "substitution_in" | "substitution_out";
    minute: number;
    player_name: string;
    jersey_number: number;
    team_name: string;
    notes?: string | null;
  }>;
}

export function validateFairPlayScore(score: number): boolean {
  return Number.isInteger(score) && score >= 1 && score <= 10;
}

export function formatBapStatusBadge(status?: MatchReportStatus | string): { label: string; color: string } {
  switch (status) {
    case "locked":
      return { label: "Sah & Terkunci", color: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    case "submitted":
      return { label: "Menunggu Pengesahan", color: "bg-amber-50 text-amber-700 border-amber-200" };
    case "draft":
      return { label: "Draf Laporan", color: "bg-blue-50 text-blue-700 border-blue-200" };
    default:
      return { label: "Belum Dibuat", color: "bg-muted text-muted-foreground border-border" };
  }
}
