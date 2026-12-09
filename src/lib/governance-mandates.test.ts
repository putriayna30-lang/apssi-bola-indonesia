import { describe, it, expect } from "vitest";
import {
  validateSkNumber,
  validateMandateDates,
  ADMIN_ROLE_LABELS,
  type RegionalBranchDashboardData,
} from "./governance-mandates";

describe("Governance Mandates Validation", () => {
  it("validates SK numbers correctly", () => {
    expect(validateSkNumber("SK-01/ASPROV/2026")).toBe(true);
    expect(validateSkNumber("1234")).toBe(true);
    expect(validateSkNumber("   ")).toBe(false);
    expect(validateSkNumber("A")).toBe(false);
  });

  it("validates valid mandate dates", () => {
    expect(validateMandateDates("2026-01-01", "2030-01-01").valid).toBe(true);
  });

  it("accepts null end date", () => {
    expect(validateMandateDates("2026-01-01", null).valid).toBe(true);
  });

  it("rejects end date that is before or equal to sk date", () => {
    const res = validateMandateDates("2026-05-10", "2026-05-10");
    expect(res.valid).toBe(false);
    expect(res.error).toContain("harus lebih besar");
  });

  it("has complete role label mapping", () => {
    expect(ADMIN_ROLE_LABELS.pssi_provincial_admin).toBe("Pengurus Asprov PSSI Sulsel");
    expect(ADMIN_ROLE_LABELS.apssi_provincial_admin).toBe("Pengurus DPD APSSI Sulsel");
    expect(ADMIN_ROLE_LABELS.pssi_regional_admin).toBe("Pengurus Askab/Askot PSSI");
    expect(ADMIN_ROLE_LABELS.apssi_regional_admin).toBe("Pengurus DPC APSSI Kab/Kota");
  });

  it("supports regional dashboard response with branch, regency, and metrics", () => {
    const dashboard: RegionalBranchDashboardData = {
      has_branch: true,
      branch: {
        mandate_id: "mandate-1",
        organization_id: "org-1",
        organization_name: "Askab PSSI Gowa",
        organization_kind: "pssi",
        organization_code: "PSSI-KB-7306",
        role: "pssi_regional_admin",
        position: "Ketua",
        sk_number: "SK-01/2026",
        sk_date: "2026-01-01",
        start_date: "2026-01-01",
        end_date: null,
        sk_document_url: null,
      },
      regency: { id: "regency-1", code: "73.06", name: "Kabupaten Gowa", type: "kabupaten" },
      metrics: { total_clubs: 12, total_coaches: 8, total_referees: 6, total_competitions: 2 },
    };

    expect(dashboard.has_branch).toBe(true);
    expect(dashboard.branch?.organization_kind).toBe("pssi");
    expect(dashboard.regency?.type).toBe("kabupaten");
    expect(dashboard.metrics?.total_clubs).toBe(12);
  });
});
