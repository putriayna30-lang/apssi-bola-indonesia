import { describe, expect, it } from "vitest";
import {
  formatCompetitionFormat,
  formatScreeningStatus,
} from "@/lib/competition-management";

describe("B2B Tournament Registration & Screening Flow", () => {
  it("maps competition screening states correctly", () => {
    const pending = formatScreeningStatus("pending");
    expect(pending.label).toBe("Menunggu");
    expect(pending.variant).toBe("outline");

    const verified = formatScreeningStatus("verified");
    expect(verified.label).toBe("Lolos");
    expect(verified.variant).toBe("default");

    const rejected = formatScreeningStatus("rejected");
    expect(rejected.label).toBe("Ditolak");
    expect(rejected.variant).toBe("destructive");
  });

  it("supports all official grassroots match formats", () => {
    expect(formatCompetitionFormat("group_and_knockout")).toBe("Grup & Gugur");
    expect(formatCompetitionFormat("full_league")).toBe("Liga Penuh");
    expect(formatCompetitionFormat("knockout")).toBe("Sistem Gugur");
  });
});
