import { describe, expect, it } from "vitest";
import {
  canApproveTransfer,
  canCancelTransfer,
  checkDateOverlap,
  formatMovementBadge,
  formatRegistrationStatus,
  validateTransferDates,
} from "./player-transfer";

describe("player transfer rules", () => {
  it("requires both loan dates", () => {
    expect(validateTransferDates()).toBe("Tanggal mulai dan selesai peminjaman wajib diisi.");
    expect(validateTransferDates("2026-06-01")).toBe("Tanggal mulai dan selesai peminjaman wajib diisi.");
    expect(validateTransferDates(null, "2026-06-02")).toBe("Tanggal mulai dan selesai peminjaman wajib diisi.");
  });

  it("rejects malformed or impossible calendar dates", () => {
    expect(validateTransferDates("2026-02-30", "2026-03-01")).toBe("Format tanggal peminjaman tidak valid.");
    expect(validateTransferDates("2026-06-01", "not-a-date")).toBe("Format tanggal peminjaman tidak valid.");
  });

  it("requires the loan end date to be after its start date", () => {
    expect(validateTransferDates("2026-06-02", "2026-06-02")).toBe("Tanggal selesai peminjaman harus setelah tanggal mulai.");
    expect(validateTransferDates("2026-06-03", "2026-06-02")).toBe("Tanggal selesai peminjaman harus setelah tanggal mulai.");
    expect(validateTransferDates("2026-06-02", "2026-06-03")).toBeNull();
  });

  it("only allows pending-origin requests to be approved", () => {
    expect(canApproveTransfer("pending_origin")).toBe(true);
    expect(canApproveTransfer("approved")).toBe(false);
    expect(canApproveTransfer("rejected")).toBe(false);
  });

  it("only allows pending-origin requests to be cancelled", () => {
    expect(canCancelTransfer("pending_origin")).toBe(true);
    expect(canCancelTransfer("approved")).toBe(false);
    expect(canCancelTransfer("rejected")).toBe(false);
    expect(canCancelTransfer("cancelled")).toBe(false);
  });

  it("formats movement types with a fallback badge", () => {
    expect(formatMovementBadge("permanent")).toEqual({ label: "Transfer Permanen", variant: "default" });
    expect(formatMovementBadge("loan")).toEqual({ label: "Pinjaman", variant: "secondary" });
    expect(formatMovementBadge("unknown")).toEqual({ label: "Perpindahan", variant: "outline" });
  });

  it("translates raw database registration status into localized labels", () => {
    expect(formatRegistrationStatus("approved")).toEqual({ label: "Disetujui", variant: "secondary" });
    expect(formatRegistrationStatus("pending")).toEqual({ label: "Menunggu Persetujuan", variant: "outline" });
    expect(formatRegistrationStatus("rejected")).toEqual({ label: "Ditolak", variant: "destructive" });
    expect(formatRegistrationStatus("released")).toEqual({ label: "Dilepas", variant: "outline" });
    expect(formatRegistrationStatus("transferred")).toEqual({ label: "Ditransfer", variant: "outline" });
  });

  it("detects date overlap for loans accurately", () => {
    expect(checkDateOverlap("2026-06-01", "2026-06-15", "2026-06-10", "2026-06-25")).toBe(true);
    expect(checkDateOverlap("2026-06-01", "2026-06-10", "2026-06-11", "2026-06-20")).toBe(false);
    expect(checkDateOverlap("2026-06-01", "2026-06-10", "2026-06-10", "2026-06-20")).toBe(true);
  });
});