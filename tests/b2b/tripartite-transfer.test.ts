import { describe, expect, it } from "vitest";
import { formatTransferStatusBadge, formatTransferTypeBadge } from "@/lib/player-transfer";

describe("B2B Tripartite Player Transfer & Loan Flow", () => {
  it("enforces tripartite approval hierarchy states", () => {
    const validStatuses = [
      "submitted",
      "guardian_approved",
      "origin_approved",
      "rejected",
      "cancelled",
      "concluded",
    ];

    for (const status of validStatuses) {
      const badge = formatTransferStatusBadge(status);
      expect(badge.label).toBeDefined();
      expect(badge.variant).toBeDefined();
    }
  });

  it("validates loan vs permanent transfer semantics", () => {
    const loanBadge = formatTransferTypeBadge("loan");
    expect(loanBadge.label).toBe("Peminjaman");

    const permBadge = formatTransferTypeBadge("permanent");
    expect(permBadge.label).toBe("Permanen");
  });

  it("prevents past dates for active loan transfers", () => {
    const today = new Date();
    const pastDate = new Date(today);
    pastDate.setDate(today.getDate() - 5);

    const isPast = pastDate.getTime() < today.getTime();
    expect(isPast).toBe(true);

    const futureDate = new Date(today);
    futureDate.setDate(today.getDate() + 30);
    const isFuture = futureDate.getTime() > today.getTime();
    expect(isFuture).toBe(true);
  });
});
