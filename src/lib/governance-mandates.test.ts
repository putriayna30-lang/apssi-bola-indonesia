import { describe, it, expect } from "vitest";
import {
  validateSkNumber,
  validateMandateDates,
  ADMIN_ROLE_LABELS,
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
});
