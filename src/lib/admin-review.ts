export const REVIEW_ADMIN_ROLES = [
  "platform_super_admin",
  "pssi_provincial_admin",
  "pssi_regional_admin",
  "apssi_provincial_admin",
  "apssi_regional_admin",
] as const;

export type ReviewAdminRole = (typeof REVIEW_ADMIN_ROLES)[number];
export type IdentityApprovalScope =
  | "platform"
  | "pssi_regional"
  | "pssi_provincial"
  | "apssi_regional"
  | "apssi_provincial";

export type FootballIdTargetStatus = "suspended" | "revoked" | "active";
export type FootballInstitution = "pssi" | "apssi";

export function isReviewAdmin(roles: readonly string[]): boolean {
  return REVIEW_ADMIN_ROLES.some((role) => roles.includes(role));
}

export function isProvincialReviewer(roles: readonly string[]): boolean {
  return roles.some((role) =>
    ["pssi_provincial_admin", "apssi_provincial_admin"].includes(role),
  );
}

export function isRegionalReviewer(roles: readonly string[]): boolean {
  return roles.some((role) => role === "pssi_regional_admin" || role === "apssi_regional_admin");
}

export function canReviewApproval(
  roles: readonly string[],
  regency: string | null | undefined,
  targetScope: IdentityApprovalScope,
  scopeCityId: string | null,
): boolean {
  if (roles.includes("platform_super_admin")) return targetScope !== "platform";
  if (targetScope === "platform") return false;

  const organization = targetScope.startsWith("pssi_") ? "pssi" : "apssi";
  if (targetScope.endsWith("provincial")) {
    return roles.includes(organization === "pssi" ? "pssi_provincial_admin" : "apssi_provincial_admin");
  }
  return (
    roles.includes(organization === "pssi" ? "pssi_provincial_admin" : "apssi_provincial_admin") ||
    (roles.includes(organization === "pssi" ? "pssi_regional_admin" : "apssi_regional_admin") &&
      regency === scopeCityId)
  );
}

export function canApproveDuplicate(
  roles: readonly string[],
  targetScope: IdentityApprovalScope,
): boolean {
  if (roles.includes("platform_super_admin")) return targetScope !== "platform";
  if (targetScope === "platform") return false;
  const organization = targetScope.startsWith("pssi_") ? "pssi" : "apssi";
  return roles.includes(organization === "pssi" ? "pssi_provincial_admin" : "apssi_provincial_admin");
}

export function canEscalateApproval(
  roles: readonly string[],
  targetScope: IdentityApprovalScope,
): boolean {
  if (targetScope !== "pssi_regional" && targetScope !== "apssi_regional") return false;
  const organization = targetScope.startsWith("pssi_") ? "pssi" : "apssi";
  return (
    roles.includes(organization === "pssi" ? "pssi_regional_admin" : "apssi_regional_admin") &&
    !roles.includes(organization === "pssi" ? "pssi_provincial_admin" : "apssi_provincial_admin") &&
    !roles.includes("platform_super_admin")
  );
}

export function rejectionReasonError(reason: string): string | null {
  return reason.trim().length >= 5 ? null : "Alasan penolakan wajib diisi minimal 5 karakter.";
}

export function canManageFootballIdStatus(
  roles: readonly string[],
  adminRegency: string | null | undefined,
  targetStatus: FootballIdTargetStatus,
  ownerRegency: string | null | undefined,
  institution: FootballInstitution,
): boolean {
  if (roles.includes("platform_super_admin")) return true;
  const provincialRole = `${institution}_provincial_admin`;
  const regionalRole = `${institution}_regional_admin`;
  if (roles.includes(provincialRole)) return true;
  return (
    targetStatus !== "revoked" &&
    roles.includes(regionalRole) &&
    Boolean(adminRegency) &&
    adminRegency === ownerRegency
  );
}

export function canInvestigateDuplicate(
  roles: readonly string[],
  targetScope: IdentityApprovalScope,
): boolean {
  if (roles.includes("platform_super_admin")) return true;
  if (targetScope === "platform") return false;
  const institution = targetScope.startsWith("pssi_") ? "pssi" : "apssi";
  return roles.includes(`${institution}_provincial_admin`);
}

export function officialReasonError(reason: string): string | null {
  return reason.trim().length >= 10 ? null : "Alasan resmi wajib diisi minimal 10 karakter.";
}

export function calculateAge(birthDate: string, today = new Date()): number {
  const date = new Date(`${birthDate}T00:00:00`);
  let age = today.getFullYear() - date.getFullYear();
  const beforeBirthday =
    today.getMonth() < date.getMonth() ||
    (today.getMonth() === date.getMonth() && today.getDate() < date.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export function adminTerritoryLabel(roles: readonly string[], regency: string | null | undefined): string {
  if (roles.includes("platform_super_admin")) return "Wilayah Penugasan: Antrean Pusat";
  if (isProvincialReviewer(roles)) {
    return "Wilayah Penugasan: Tingkat Provinsi (Seluruh Kab/Kota Sulsel)";
  }
  const organization = roles.includes("pssi_regional_admin") ? "PSSI" : "APSSI";
  const city = regency || "Belum diatur";
  const regionalName = city.startsWith("Kota ")
    ? `Askot ${organization} ${city.slice(5)}`
    : organization === "APSSI"
      ? `DPC APSSI ${city}`
      : `Askab PSSI ${city}`;
  return `Wilayah Penugasan: ${regionalName}`;
}