import { describe, expect, it } from "vitest";
import {
  canReviewRefereeLicense,
  formatRefereeLicenseLabel,
  validateRefereeCertificateNumber,
  validateRefereeLicenseDates,
} from "./referee-management";

describe("referee management helpers", () => {
  it("formats referee license labels", () => {
    expect(formatRefereeLicenseLabel("c3_regional")).toBe("C3 Askab/Askot");
    expect(formatRefereeLicenseLabel("c2_provincial")).toBe("C2 Asprov");
    expect(formatRefereeLicenseLabel("c1_national")).toBe("C1 Nasional PSSI");
    expect(formatRefereeLicenseLabel("fifa")).toBe("FIFA");
  });

  it("validates certificate numbers", () => {
    expect(validateRefereeCertificateNumber("  ")).not.toBeNull();
    expect(validateRefereeCertificateNumber("ABC1")).not.toBeNull();
    expect(validateRefereeCertificateNumber("PSSI-WST-2026-001")).toBeNull();
  });

  it("rejects future or reversed license dates", () => {
    expect(validateRefereeLicenseDates("2999-01-01", null)).toContain("masa depan");
    expect(validateRefereeLicenseDates("2025-12-10", "2025-12-09")).toContain("sesudah");
    expect(validateRefereeLicenseDates("2025-12-10", "2027-12-10")).toBeNull();
  });

  it("allows only PSSI and super admin reviewers", () => {
    expect(canReviewRefereeLicense(["pssi_provincial_admin"])).toBe(true);
    expect(canReviewRefereeLicense(["pssi_regional_admin"])).toBe(true);
    expect(canReviewRefereeLicense(["platform_super_admin"])).toBe(true);
    expect(canReviewRefereeLicense(["apssi_provincial_admin"])).toBe(false);
    expect(canReviewRefereeLicense(["player"])).toBe(false);
  });
});
