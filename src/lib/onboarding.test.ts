import { describe, expect, it } from "vitest";
import { ONBOARDING_PERSONAS, getPersonaConfig, isAllowedSelfServicePersona } from "./onboarding";

describe("onboarding personas configuration", () => {
  it("contains all 5 essential operational personas", () => {
    const keys = ONBOARDING_PERSONAS.map((persona) => persona.key);
    expect(keys).toEqual(["player", "parent_guardian", "club_manager", "coach", "referee"]);
  });

  it("identifies self-service personas correctly and rejects admin personas", () => {
    expect(isAllowedSelfServicePersona("parent_guardian")).toBe(true);
    expect(isAllowedSelfServicePersona("club_manager")).toBe(true);
    expect(isAllowedSelfServicePersona("platform_super_admin")).toBe(false);
    expect(isAllowedSelfServicePersona("pssi_provincial_admin")).toBe(false);
  });

  it("returns correct routing configuration for each persona", () => {
    expect(getPersonaConfig("player")?.targetPath).toBe("/verifikasi-identitas");
    expect(getPersonaConfig("club_manager")?.targetPath).toBe("/klub");
  });
});
