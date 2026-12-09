import { describe, expect, it } from "vitest";
import {
  formatConsentType,
  SAFEGUARDING_CATEGORIES,
  SAFEGUARDING_URGENCIES,
  validateRevocationReason,
  validateSafeguardingInput,
} from "./safeguarding-pdp";

const validReport = {
  reported_person_name: "Nama Terlapor",
  description: "Kronologi kejadian yang cukup panjang untuk diuji.",
  incident_category: "bullying",
  urgency: "medium",
};

describe("safeguarding-pdp", () => {
  it("rejects missing report names and short descriptions", () => {
    expect(validateSafeguardingInput({ ...validReport, reported_person_name: " " }).error).toContain("Nama pihak");
    expect(validateSafeguardingInput({ ...validReport, description: "Terlalu singkat" }).error).toContain("20 karakter");
  });

  it("validates incident age range and integer values", () => {
    expect(validateSafeguardingInput({ ...validReport, victim_approx_age: 3 }).error).toContain("antara 4 hingga 25");
    expect(validateSafeguardingInput({ ...validReport, victim_approx_age: 25.5 }).valid).toBe(false);
    expect(validateSafeguardingInput({ ...validReport, victim_approx_age: 12 }).valid).toBe(true);
  });

  it("rejects unknown category and urgency values", () => {
    expect(validateSafeguardingInput({ ...validReport, incident_category: "toString" }).valid).toBe(false);
    expect(validateSafeguardingInput({ ...validReport, urgency: "urgent" }).valid).toBe(false);
  });

  it("rejects short consent revocation reasons", () => {
    expect(validateRevocationReason("singkat").error).toContain("minimal 8 karakter");
    expect(validateRevocationReason("alasan pencabutan").valid).toBe(true);
  });

  it("provides category, urgency, and consent labels", () => {
    expect(SAFEGUARDING_CATEGORIES.bullying).toBe("Perundungan (Bullying)");
    expect(SAFEGUARDING_URGENCIES.critical.label).toBe("Kritis / Darurat");
    expect(SAFEGUARDING_URGENCIES.high.colorClass).toContain("text-destructive");
    expect(formatConsentType("data_processing")).toContain("UU PDP");
  });
});