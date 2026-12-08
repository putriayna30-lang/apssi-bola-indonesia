import { supabase } from "@/integrations/supabase/client";

export interface EcosystemMetrics {
  totalAthletes: number;
  totalVerifiedAthletes: number;
  totalClubs: number;
  totalCoaches: number;
  totalActiveCompetitions: number;
  totalActiveMandates: number;
  pendingIdentityVerifications: number;
  pendingCoachLicenses: number;
}

export interface AppSystemSettings {
  activeSeason: string;
  dynamicQrTtlSeconds: number;
  minorSafeguardingAgeLimit: number;
  hotlineWhatsapp: string;
  supportEmail: string;
  emergencyLockdown: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSystemSettings = {
  activeSeason: "2026/2027",
  dynamicQrTtlSeconds: 30,
  minorSafeguardingAgeLimit: 18,
  hotlineWhatsapp: "+6281234567890",
  supportEmail: "sekretariat@apssi-sulsel.org",
  emergencyLockdown: false,
};

export async function fetchEcosystemMetrics(): Promise<EcosystemMetrics> {
  const [athletes, verifiedAthletes, clubs, coaches, competitions, mandates, identities, licenses] = await Promise.all([
    supabase.from("players").select("id", { count: "exact", head: true }),
    supabase.from("football_ids").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("organizations").select("id", { count: "exact", head: true }).in("kind", ["ssb", "club", "academy"]),
    supabase.from("coaches").select("id", { count: "exact", head: true }).eq("status", "verified"),
    supabase.from("competitions").select("id", { count: "exact", head: true }).eq("status", "ongoing"),
    supabase.from("admin_mandates").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("identity_verifications").select("id", { count: "exact", head: true }).eq("status", "under_review"),
    supabase.from("coach_licenses").select("id", { count: "exact", head: true }).eq("verification_status", "pending"),
  ]);

  return {
    totalAthletes: athletes.count ?? 0,
    totalVerifiedAthletes: verifiedAthletes.count ?? 0,
    totalClubs: clubs.count ?? 0,
    totalCoaches: coaches.count ?? 0,
    totalActiveCompetitions: competitions.count ?? 0,
    totalActiveMandates: mandates.count ?? 0,
    pendingIdentityVerifications: identities.count ?? 0,
    pendingCoachLicenses: licenses.count ?? 0,
  };
}

export async function fetchRecentAuditLogs(limit = 10) {
  const { data, error } = await supabase
    .from("audit_logs")
    .select("id, table_name, record_id, action, changed_by, created_at, old_data, new_data")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function fetchRecentDataAccessLogs(limit = 10) {
  const { data, error } = await supabase
    .from("data_access_logs")
    .select("id, accessor_user_id, target_user_id, access_type, access_reason, resource_path, metadata, accessed_at")
    .order("accessed_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export function validateSettingsInput(settings: Partial<AppSystemSettings>): { valid: boolean; error?: string } {
  if (settings.dynamicQrTtlSeconds !== undefined && (settings.dynamicQrTtlSeconds < 10 || settings.dynamicQrTtlSeconds > 300)) {
    return { valid: false, error: "Masa berlaku Dynamic QR harus antara 10 hingga 300 detik." };
  }
  if (settings.minorSafeguardingAgeLimit !== undefined && (settings.minorSafeguardingAgeLimit < 12 || settings.minorSafeguardingAgeLimit > 21)) {
    return { valid: false, error: "Batas usia safeguarding harus antara 12 hingga 21 tahun." };
  }
  return { valid: true };
}
