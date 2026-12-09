import { supabase } from "@/integrations/supabase/client";

export type AdminRoleType =
  | "platform_super_admin"
  | "pssi_provincial_admin"
  | "pssi_regional_admin"
  | "apssi_provincial_admin"
  | "apssi_regional_admin";

export interface GrantAdminMandateParams {
  userId: string;
  organizationId: string;
  role: AdminRoleType;
  position: string;
  skNumber: string;
  skDate: string;
  endDate?: string | null;
  skDocumentUrl?: string | null;
  notes?: string | null;
}

export interface RegionalBranchSummary {
  regency_id: string;
  regency_code: string;
  regency_name: string;
  regency_type: "kabupaten" | "kota";
  pssi_org_id: string | null;
  pssi_org_name: string | null;
  pssi_active_mandates_count: number;
  apssi_org_id: string | null;
  apssi_org_name: string | null;
  apssi_active_mandates_count: number;
}

export interface RegionalBranchDashboardData {
  has_branch: boolean;
  branch?: {
    mandate_id: string;
    organization_id: string;
    organization_name: string;
    organization_kind: "pssi" | "apssi";
    organization_code: string;
    role: AdminRoleType;
    position: string;
    sk_number: string;
    sk_date: string;
    start_date: string;
    end_date: string | null;
    sk_document_url: string | null;
  };
  regency?: {
    id: string;
    code: string;
    name: string;
    type: "kabupaten" | "kota";
  };
  metrics?: {
    total_clubs: number;
    total_coaches: number;
    total_referees: number;
    total_competitions: number;
  };
}

export const ADMIN_ROLE_LABELS: Record<AdminRoleType, string> = {
  platform_super_admin: "Super Admin Platform",
  pssi_provincial_admin: "Pengurus Asprov PSSI Sulsel",
  pssi_regional_admin: "Pengurus Askab/Askot PSSI",
  apssi_provincial_admin: "Pengurus DPD APSSI Sulsel",
  apssi_regional_admin: "Pengurus DPC APSSI Kab/Kota",
};

export async function uploadMandateDocument(file: File, regencyCode?: string): Promise<string> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Ukuran berkas SK maksimal 5 MB.");
  }
  const allowedTypes = ["application/pdf", "image/jpeg", "image/png"];
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Format berkas SK harus berupa PDF, JPG, atau PNG.");
  }
  const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
  const prefix = regencyCode ? `${regencyCode}/` : "";
  const storagePath = `mandates/${prefix}${Date.now()}_${cleanName}`;

  const { error } = await supabase.storage
    .from("mandate-documents")
    .upload(storagePath, file, { cacheControl: "3600", upsert: false });

  if (error) throw error;
  return storagePath;
}

export async function getMandateDocumentSignedUrl(pathOrUrl: string): Promise<string> {
  if (!pathOrUrl) return "";
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }
  const { data, error } = await supabase.storage
    .from("mandate-documents")
    .createSignedUrl(pathOrUrl, 60);

  if (error || !data?.signedUrl) return "";
  return data.signedUrl;
}

export function validateSkNumber(sk: string): boolean {
  return typeof sk === "string" && sk.trim().length >= 4;
}

export function validateMandateDates(skDate: string, endDate?: string | null): { valid: boolean; error?: string } {
  const sk = new Date(`${skDate}T00:00:00`);
  if (Number.isNaN(sk.getTime())) return { valid: false, error: "Format tanggal SK tidak valid." };
  if (endDate) {
    const end = new Date(`${endDate}T00:00:00`);
    if (Number.isNaN(end.getTime())) return { valid: false, error: "Format tanggal akhir masa bakti tidak valid." };
    if (end <= sk) return { valid: false, error: "Tanggal akhir masa bakti harus lebih besar dari tanggal penetapan SK." };
  }
  return { valid: true };
}

export async function grantAdminMandate(params: GrantAdminMandateParams) {
  const dateCheck = validateMandateDates(params.skDate, params.endDate);
  if (!dateCheck.valid) throw new Error(dateCheck.error);

  const rpcClient = supabase as unknown as { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }> };
  const { data, error } = await rpcClient.rpc("grant_admin_mandate", {
    _user_id: params.userId,
    _organization_id: params.organizationId,
    _role: params.role,
    _position: params.position.trim(),
    _sk_number: params.skNumber.trim(),
    _sk_date: params.skDate,
    _end_date: params.endDate || null,
    _sk_document_url: params.skDocumentUrl || null,
    _notes: params.notes || null,
  });
  if (error) throw error;
  return data;
}

export async function revokeAdminMandate(mandateId: string, reason: string) {
  if (!reason || reason.trim().length < 5) throw new Error("Alasan pencabutan mandat minimal 5 karakter.");
  const rpcClient = supabase as unknown as { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }> };
  const { data, error } = await rpcClient.rpc("revoke_admin_mandate", {
    _mandate_id: mandateId,
    _reason: reason.trim(),
  });
  if (error) throw error;
  return data;
}

export async function fetchRegionalBranchesSummary() {
  const rpcClient = supabase as unknown as { rpc: (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }> };
  const { data, error } = await rpcClient.rpc("get_regional_branches_summary", {});
  if (error) throw error;
  return (data || []) as RegionalBranchSummary[];
}

export async function fetchMyRegionalBranchDashboard(): Promise<RegionalBranchDashboardData> {
  const rpcClient = supabase as unknown as { rpc: (fn: string) => Promise<{ data: unknown; error: { message: string } | null }> };
  const { data, error } = await rpcClient.rpc("get_my_regional_branch_dashboard");
  if (error) throw error;
  return (data ?? { has_branch: false }) as RegionalBranchDashboardData;
}
