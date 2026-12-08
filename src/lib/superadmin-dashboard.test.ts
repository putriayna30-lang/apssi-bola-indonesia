import { describe, expect, it } from "vitest";
import { DEFAULT_APP_SETTINGS, validateSettingsInput } from "./superadmin-dashboard";

describe("superadmin-dashboard helper tests", () => {
  it("provides valid default app settings", () => {
    expect(DEFAULT_APP_SETTINGS.activeSeason).toBe("2026/2027");
    expect(DEFAULT_APP_SETTINGS.dynamicQrTtlSeconds).toBe(30);
    expect(DEFAULT_APP_SETTINGS.minorSafeguardingAgeLimit).toBe(18);
    expect(DEFAULT_APP_SETTINGS.emergencyLockdown).toBe(false);
  });

  it("validates dynamic QR TTL within allowable bounds", () => {
    expect(validateSettingsInput({ dynamicQrTtlSeconds: 30 }).valid).toBe(true);
    expect(validateSettingsInput({ dynamicQrTtlSeconds: 5 }).valid).toBe(false);
    expect(validateSettingsInput({ dynamicQrTtlSeconds: 305 }).valid).toBe(false);
  });

  it("validates minor safeguarding age limit threshold", () => {
    expect(validateSettingsInput({ minorSafeguardingAgeLimit: 18 }).valid).toBe(true);
    expect(validateSettingsInput({ minorSafeguardingAgeLimit: 10 }).valid).toBe(false);
    expect(validateSettingsInput({ minorSafeguardingAgeLimit: 25 }).valid).toBe(false);
  });
});
