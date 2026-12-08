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

export const ADMIN_ROLE_LABELS: Record<AdminRoleType, string> = {
  platform_super_admin: "Super Admin Platform",
  pssi_provincial_admin: "Pengurus Asprov PSSI Sulsel",
  pssi_regional_admin: "Pengurus Askab/Askot PSSI",
  apssi_provincial_admin: "Pengurus DPD APSSI Sulsel",
  apssi_regional_admin: "Pengurus DPC APSSI Kab/Kota",
};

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
