import { describe, expect, it } from "vitest";
import { formatBapStatusBadge, validateFairPlayScore } from "./match-report-management";

describe("match report management", () => {
  it("accepts only integer fair play scores from 1 to 10", () => {
    expect(validateFairPlayScore(1)).toBe(true);
    expect(validateFairPlayScore(10)).toBe(true);
    expect(validateFairPlayScore(7)).toBe(true);
    expect(validateFairPlayScore(0)).toBe(false);
    expect(validateFairPlayScore(11)).toBe(false);
    expect(validateFairPlayScore(7.5)).toBe(false);
    expect(validateFairPlayScore(Number.NaN)).toBe(false);
  });

  it("formats every BAP status badge consistently", () => {
    expect(formatBapStatusBadge("locked").label).toBe("Sah & Terkunci");
    expect(formatBapStatusBadge("submitted").label).toBe("Menunggu Pengesahan");
    expect(formatBapStatusBadge("draft").label).toBe("Draf Laporan");
    expect(formatBapStatusBadge("verified").label).toBe("Belum Dibuat");
    expect(formatBapStatusBadge(undefined).label).toBe("Belum Dibuat");
  });
});
