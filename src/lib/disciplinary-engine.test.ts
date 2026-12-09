import { describe, expect, it } from "vitest";
import { evaluatePlayerSuspension, formatKnockoutRoundName } from "./disciplinary-engine";

describe("Disciplinary Engine Tests", () => {
  it("blocks a player sent off in the previous match before suspension is served", () => {
    const result = evaluatePlayerSuspension({
      yellowCardsCount: 0,
      hasRedCardInPreviousMatch: true,
      hasServedRedCardSuspension: false,
    });
    expect(result.isSuspended).toBe(true);
    expect(result.reason).toContain("Kartu Merah Langsung");
  });

  it("allows a player after red-card suspension is served", () => {
    const result = evaluatePlayerSuspension({
      yellowCardsCount: 0,
      hasRedCardInPreviousMatch: true,
      hasServedRedCardSuspension: true,
    });
    expect(result.isSuspended).toBe(false);
    expect(result.reason).toBeNull();
  });

  it("blocks accumulation at 2 or 4 yellow cards", () => {
    const res2 = evaluatePlayerSuspension({ yellowCardsCount: 2, hasRedCardInPreviousMatch: false, hasServedRedCardSuspension: false });
    expect(res2.isSuspended).toBe(true);
    expect(res2.reason).toContain("Akumulasi 2 Kartu Kuning");

    const res4 = evaluatePlayerSuspension({ yellowCardsCount: 4, hasRedCardInPreviousMatch: false, hasServedRedCardSuspension: false });
    expect(res4.isSuspended).toBe(true);
    expect(res4.reason).toContain("Akumulasi 4 Kartu Kuning");
  });

  it("allows 1 or 3 active yellow cards", () => {
    expect(evaluatePlayerSuspension({ yellowCardsCount: 1, hasRedCardInPreviousMatch: false, hasServedRedCardSuspension: false }).isSuspended).toBe(false);
    expect(evaluatePlayerSuspension({ yellowCardsCount: 3, hasRedCardInPreviousMatch: false, hasServedRedCardSuspension: false }).isSuspended).toBe(false);
  });

  it("formats knockout round names", () => {
    expect(formatKnockoutRoundName("quarterfinal")).toBe("Perempat Final");
    expect(formatKnockoutRoundName("semifinal")).toBe("Semifinal");
    expect(formatKnockoutRoundName("final")).toBe("Partai Final");
    expect(formatKnockoutRoundName("third_place")).toBe("Perebutan Juara 3");
  });
});
