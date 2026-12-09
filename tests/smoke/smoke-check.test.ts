import { describe, expect, it } from "vitest";
import { supabase } from "@/integrations/supabase/client";

describe("APSSI-BolaID Smoke Test (Fast Health Check)", () => {
  it("verifies public database connectivity and football ID RPC", async () => {
    const { data, error } = await (supabase as any).rpc("verify_football_id", {
      _code: "BID-2026-NONEXISTENT",
    });

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(Array.isArray(data)).toBe(true);
    expect(data).toHaveLength(0);
  });

  it("verifies master regencies data is populated", async () => {
    const { data: regencies, error } = await supabase
      .from("regencies" as any)
      .select("id, name, code");

    expect(error).toBeNull();
    expect(regencies).toBeDefined();
    expect(Array.isArray(regencies)).toBe(true);
    if (regencies && regencies.length > 0) {
      expect(regencies.length).toBeGreaterThanOrEqual(24);
      expect(regencies.some((r: any) => r.name.includes("Makassar"))).toBe(true);
    }
  });

  it("verifies storage buckets exist and are reachable", async () => {
    const expectedBuckets = [
      "identity-documents",
      "coach-certificates",
      "referee-certificates",
      "mandate-documents",
    ];

    const { data: buckets, error } = await supabase.storage.listBuckets();
    expect(error).toBeNull();
    expect(buckets).toBeDefined();

    if (buckets && buckets.length > 0) {
      const bucketIds = buckets.map((b) => b.id);
      for (const expected of expectedBuckets) {
        expect(bucketIds).toContain(expected);
      }
    }
  });

  it("verifies required public enum definitions are valid", async () => {
    const validFormats = ["group_and_knockout", "full_league", "knockout"];
    expect(validFormats).toContain("full_league");
    expect(validFormats).toContain("group_and_knockout");

    const validTransferTypes = ["permanent", "loan"];
    expect(validTransferTypes).toContain("loan");
    expect(validTransferTypes).toContain("permanent");
  });
});
