export interface DisciplinaryStatus {
  rosterId: string;
  playerName: string;
  jerseyNumber: number;
  yellowCards: number;
  redCards: number;
  isSuspended: boolean;
  suspensionReason?: string | null;
}

export function evaluatePlayerSuspension(params: {
  yellowCardsCount: number;
  hasRedCardInPreviousMatch: boolean;
  hasServedRedCardSuspension: boolean;
}): { isSuspended: boolean; reason: string | null } {
  if (params.hasRedCardInPreviousMatch && !params.hasServedRedCardSuspension) {
    return {
      isSuspended: true,
      reason: "Skorsing Kartu Merah Langsung pada pertandingan sebelumnya",
    };
  }

  if (params.yellowCardsCount > 0 && params.yellowCardsCount % 2 === 0) {
    return {
      isSuspended: true,
      reason: `Akumulasi ${params.yellowCardsCount} Kartu Kuning`,
    };
  }

  return { isSuspended: false, reason: null };
}

export const KNOCKOUT_ROUND_LABELS: Record<string, string> = {
  round_of_16: "Babak 16 Besar",
  quarterfinal: "Perempat Final",
  semifinal: "Semifinal",
  third_place: "Perebutan Juara 3",
  final: "Partai Final",
};

export function formatKnockoutRoundName(round?: string | null): string {
  if (!round) return "Fase Gugur";
  return KNOCKOUT_ROUND_LABELS[round] ?? round;
}
