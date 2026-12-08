import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import {
  ArrowLeft,
  Ban,
  Check,
  CircleAlert,
  Eye,
  FileCheck2,
  LoaderCircle,
  RotateCcw,
  Search,
  ShieldAlert,
  UserRoundCheck,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PageHeader } from "@/components/AppShell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { myIdentityQuery } from "@/lib/me";
import {
  adminTerritoryLabel,
  calculateAge,
  canApproveDuplicate,
  canEscalateApproval,
  canInvestigateDuplicate,
  canManageFootballIdStatus,
  canReviewApproval,
  isProvincialReviewer,
  isReviewAdmin,
  rejectionReasonError,
  officialReasonError,
  type IdentityApprovalScope,
  type FootballIdTargetStatus,
  type FootballInstitution,
} from "@/lib/admin-review";
import { REGENCIES } from "@/lib/labels";

type ApprovalRow = Database["public"]["Tables"]["governance_approvals"]["Row"];
type VerificationRow = Database["public"]["Tables"]["identity_verifications"]["Row"];
type DuplicateAlert = Pick<VerificationRow, "id" | "full_name" | "created_at" | "status">;
type ReviewTicket = {
  approval: ApprovalRow;
  verification: VerificationRow;
};
type QueueStatus = "pending" | "approved" | "rejected" | "all";
type ReviewDecision = "approved" | "rejected" | "escalated";
type WorkspaceTab = "reviews" | "sanctions" | "corrections";
type InvestigationRow = {
  id: string;
  user_id: string;
  full_name: string;
  birth_date: string;
  city_id: string;
  status: string;
  document_type: string;
  document_file_path: string;
  created_at: string;
  football_id_code: string | null;
  case_kind: "current" | "conflict";
};
type SanctionSearchRow = {
  id: string;
  user_id: string;
  code: string;
  status: "pending" | "active" | "suspended" | "revoked";
  full_name: string;
  regency: string | null;
  institution: FootballInstitution;
};
type GuardianReviewRecord = {
  id: string;
  full_name: string;
  relationship: "father" | "mother" | "legal_guardian";
  phone: string;
  family_card_file_path: string | null;
  verification_status: string;
};
type NameCorrectionRow = {
  id: string;
  user_id: string;
  current_name: string;
  requested_name: string;
  reason: string;
  legal_document_file_path: string;
  status: string;
  created_at: string;
};

type ChildConsentRecord = {
  id: string;
  status: string;
  relationship: string;
  terms_version: string;
  granted_at: string;
  consent_metadata: Record<string, unknown>;
};

const rpcClient = supabase as unknown as SupabaseClient;
const documentLabels: Record<string, string> = {
  ktp: "KTP",
  kia: "Kartu Identitas Anak (KIA)",
  kartu_keluarga: "Kartu Keluarga",
  akte_kelahiran: "Akta Kelahiran",
  paspor: "Paspor",
};

function scopesForRoles(roles: readonly string[]): IdentityApprovalScope[] {
  const scopes = new Set<IdentityApprovalScope>();
  if (roles.includes("platform_super_admin")) scopes.add("platform");
  if (roles.includes("pssi_regional_admin")) scopes.add("pssi_regional");
  if (roles.includes("pssi_provincial_admin")) {
    scopes.add("pssi_regional");
    scopes.add("pssi_provincial");
  }
  if (roles.includes("apssi_regional_admin")) scopes.add("apssi_regional");
  if (roles.includes("apssi_provincial_admin")) {
    scopes.add("apssi_regional");
    scopes.add("apssi_provincial");
  }
  return [...scopes];
}

function reviewQueueQuery(userId: string, roles: readonly string[]) {
  const scopes = scopesForRoles(roles);
  return {
    queryKey: ["admin-identity-review", userId, [...roles].sort()],
    queryFn: async (): Promise<ReviewTicket[]> => {
      if (scopes.length === 0) return [];
      const { data: approvals, error: approvalError } = await supabase
        .from("governance_approvals")
        .select("*")
        .eq("entity_type", "identity_verification")
        .in("target_scope", scopes)
        .order("created_at", { ascending: true })
        .limit(50);
      if (approvalError) throw approvalError;
      if (!approvals?.length) return [];

      const { data: verifications, error: verificationError } = await supabase
        .from("identity_verifications")
        .select("*")
        .in("id", approvals.map((approval) => approval.entity_id));
      if (verificationError) throw verificationError;
      const byId = new Map((verifications ?? []).map((verification) => [verification.id, verification]));
      return approvals.flatMap((approval) => {
        const verification = byId.get(approval.entity_id);
        return verification ? [{ approval, verification }] : [];
      });
    },
  };
}

function duplicateAlertsQuery(verificationId: string) {
  return {
    queryKey: ["identity-duplicate-alerts", verificationId],
    queryFn: async (): Promise<DuplicateAlert[]> => {
      const { data, error } = await rpcClient.rpc("check_identity_duplicate_alerts", {
        _verification_id: verificationId,
      });
      if (error) throw error;
      return (data ?? []) as DuplicateAlert[];
    },
  };
}

export const Route = createFileRoute("/_authenticated/admin/verifikasi")({
  ssr: false,
  loader: async ({ context }) => {
    const identity = await context.queryClient.ensureQueryData(myIdentityQuery);
    if (isReviewAdmin(identity.roles)) {
      await context.queryClient.prefetchQuery(reviewQueueQuery(identity.userId, identity.roles));
    }
  },
  head: () => ({
    meta: [
      { title: "Portal Review Admin — APSSI-BolaID" },
      { name: "description", content: "Tinjau dan tetapkan pengajuan verifikasi identitas Football ID." },
      { property: "og:title", content: "Portal Review Admin — APSSI-BolaID" },
      { property: "og:description", content: "Antrean penugasan dan review identitas Football ID." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminVerificationPortal,
});

function AdminVerificationPortal() {
  const { data: identity } = useSuspenseQuery(myIdentityQuery);
  const allowed = isReviewAdmin(identity.roles);
  const provincial = isProvincialReviewer(identity.roles);
  const canProcessNameCorrections = identity.roles.includes("platform_super_admin") || provincial;
  const canInvestigate = identity.roles.includes("platform_super_admin") || provincial;
  const queryClient = useQueryClient();
  const queue = useQuery({
    ...reviewQueueQuery(identity.userId, identity.roles),
    enabled: allowed,
  });
  const [statusFilter, setStatusFilter] = useState<QueueStatus>("pending");
  const [cityFilter, setCityFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmApproval, setConfirmApproval] = useState(false);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("reviews");
  const [investigationId, setInvestigationId] = useState<string | null>(null);
  const investigation = useQuery({
    queryKey: ["duplicate-investigation", investigationId],
    enabled: Boolean(investigationId && canInvestigate),
    queryFn: async (): Promise<InvestigationRow[]> => {
      const { data, error } = await rpcClient.rpc("get_duplicate_investigation_details", {
        _verification_id: investigationId!,
      });
      if (error) throw error;
      return (data ?? []) as InvestigationRow[];
    },
  });
  const [selectedConflictId, setSelectedConflictId] = useState<string | null>(null);
  const [resolutionAction, setResolutionAction] = useState("");
  const [resolutionJustification, setResolutionJustification] = useState("");
  const [investigationSignedUrls, setInvestigationSignedUrls] = useState<Record<string, string>>({});
  const selected = queue.data?.find((ticket) => ticket.approval.id === selectedId) ?? null;
  const selectedMinor = selected ? calculateAge(selected.verification.birth_date) < 18 : false;
  const childSafeguarding = useQuery({
    ...childSafeguardingQuery(selected?.verification.user_id ?? ""),
    enabled: Boolean(selected && selectedMinor),
  });
  const [guardianProofUrl, setGuardianProofUrl] = useState<string | null>(null);
  const [childIdentityValid, setChildIdentityValid] = useState(false);
  const [childNameMatchesProof, setChildNameMatchesProof] = useState(false);
  const selectedReviewAllowed = selected
    ? canReviewApproval(
        identity.roles,
        identity.profile?.regency,
        selected.approval.target_scope as IdentityApprovalScope,
        selected.approval.scope_city_id,
      )
    : false;
  const duplicateQuery = useQuery({
    ...duplicateAlertsQuery(selected?.verification.id ?? ""),
    enabled: !!selected,
  });
  const signedUrlMutation = useMutation({
    mutationFn: async (path: string) => {
      const { data, error } = await supabase.storage.from("identity-documents").createSignedUrl(path, 60);
      if (error || !data?.signedUrl) throw new Error("Pratinjau dokumen tidak tersedia.");
      if (selected) {
        const { error: logError } = await rpcClient.rpc("log_sensitive_data_access", {
          _target_user_id: selected.verification.user_id,
          _access_type: "view_identity_document",
          _resource_path: path,
          _access_reason: "Verifikasi dokumen identitas atlet",
          _metadata: { source: "admin_verification", expires_seconds: 60 },
        });
        if (logError) throw logError;
      }
      return data.signedUrl;
    },
    onSuccess: setSignedUrl,
    onError: (error) => toast.error(error instanceof Error ? error.message : "Gagal membuka dokumen."),
  });
  const guardianProofMutation = useMutation({
    mutationFn: async (path: string) => {
      const { data, error } = await supabase.storage.from("identity-documents").createSignedUrl(path, 60);
      if (error || !data?.signedUrl) throw new Error("Bukti hubungan keluarga tidak tersedia.");
      if (selected) {
        const { error: logError } = await rpcClient.rpc("log_sensitive_data_access", {
          _target_user_id: selected.verification.user_id,
          _access_type: "view_guardian_document",
          _resource_path: path,
          _access_reason: "Verifikasi bukti perwalian dan KK/Akta wali",
          _metadata: { source: "guardian_review", expires_seconds: 60 },
        });
        if (logError) throw logError;
      }
      return data.signedUrl;
    },
    onSuccess: setGuardianProofUrl,
    onError: (error) => toast.error(error instanceof Error ? error.message : "Gagal membuka bukti perwalian."),
  });
  const refreshQueue = () => queryClient.invalidateQueries({ queryKey: ["admin-identity-review", identity.userId] });
  const assignMutation = useMutation({
    mutationFn: async ({ approvalId, organization }: { approvalId: string; organization: "pssi" | "apssi" }) => {
      const { error } = await rpcClient.rpc("assign_identity_verification_scope", {
        _approval_id: approvalId,
        _organization: organization,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Pengajuan berhasil ditugaskan.");
      closeReview();
      await refreshQueue();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Gagal menetapkan instansi."),
  });
  const reviewMutation = useMutation({
    mutationFn: async ({ decision, reason }: { decision: ReviewDecision; reason?: string }) => {
      if (!selected) throw new Error("Pilih pengajuan yang akan ditinjau.");
      if (!selectedReviewAllowed) throw new Error("Akun ini tidak berwenang meninjau tiket tersebut.");
      if (decision === "approved" && selectedMinor && (!childIdentityValid || !childNameMatchesProof)) {
        throw new Error("Selesaikan checklist safeguarding anak sebelum menyetujui.");
      }
      const reviewNotes = selectedMinor
        ? [notes.trim(), `Checklist safeguarding: dokumen identitas anak ${childIdentityValid ? "valid" : "belum diverifikasi"}; nama pada bukti keluarga ${childNameMatchesProof ? "sesuai" : "belum diverifikasi"}.`].filter(Boolean).join("\n")
        : notes.trim();
      if (decision === "approved" && selectedMinor) {
        const { error } = await rpcClient.rpc("review_minor_identity_verification", {
          _approval_id: selected.approval.id,
          _notes: reviewNotes || null,
          _child_identity_valid: childIdentityValid,
          _name_matches_family_document: childNameMatchesProof,
        });
        if (error) throw error;
        return;
      }
      const { error } = await rpcClient.rpc("review_identity_verification", {
        _approval_id: selected.approval.id,
        _decision: decision,
        _notes: reviewNotes || null,
        _rejection_reason: reason ?? null,
      });
      if (error) throw error;
    },
    onSuccess: async (_, variables) => {
      toast.success(
        variables.decision === "approved"
          ? "Identitas terverifikasi dan Football ID diaktifkan."
          : variables.decision === "rejected"
            ? "Pengajuan verifikasi ditolak."
            : "Pengajuan dieskalasi ke tingkat provinsi.",
      );
      closeReview();
      await refreshQueue();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Keputusan belum tersimpan."),
  });
  const resolutionMutation = useMutation({
    mutationFn: async () => {
      const current = investigation.data?.find((row) => row.case_kind === "current");
      const selectedConflict = investigation.data?.find((row) => row.case_kind === "conflict" && row.id === selectedConflictId)
        ?? investigation.data?.find((row) => row.case_kind === "conflict");
      if (!current || !selectedConflict) throw new Error("Akun konflik tidak ditemukan.");
      if (!canInvestigateDuplicate(identity.roles, selected?.approval.target_scope as IdentityApprovalScope)) {
        throw new Error("Investigasi duplikasi hanya dapat diputus Admin Provinsi.");
      }
      const reasonError = officialReasonError(resolutionJustification);
      if (reasonError) throw new Error(reasonError);
      const { error } = await rpcClient.rpc("resolve_identity_duplicate", {
        _pending_verification_id: current.id,
        _conflicting_verification_id: selectedConflict.id,
        _action: resolutionAction,
        _justification: resolutionJustification.trim(),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Putusan investigasi dan berita acara berhasil disimpan.");
      closeInvestigation();
      closeReview();
      await refreshQueue();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Putusan investigasi gagal disimpan."),
  });

  function closeReview() {
    setSelectedId(null);
    setSignedUrl(null);
    setConfirmApproval(false);
    setRejecting(false);
    setRejectionReason("");
    setNotes("");
    setGuardianProofUrl(null);
    setChildIdentityValid(false);
    setChildNameMatchesProof(false);
    signedUrlMutation.reset();
    guardianProofMutation.reset();
  }

  function closeInvestigation() {
    setInvestigationId(null);
    setSelectedConflictId(null);
    setResolutionAction("");
    setResolutionJustification("");
    setInvestigationSignedUrls({});
    resolutionMutation.reset();
  }

  async function createInvestigationSignedUrl(row: InvestigationRow) {
    const { data, error } = await supabase.storage
      .from("identity-documents")
      .createSignedUrl(row.document_file_path, 60);
    if (error || !data?.signedUrl) {
      toast.error("Tautan dokumen sementara tidak tersedia.");
      return;
    }
    const { error: logError } = await rpcClient.rpc("log_sensitive_data_access", {
      _target_user_id: row.user_id,
      _access_type: "investigate_duplicate",
      _resource_path: row.document_file_path,
      _access_reason: "Investigasi duplikasi dokumen identitas",
      _metadata: { verification_id: row.id, expires_seconds: 60 },
    });
    if (logError) {
      toast.error("Tautan terbuka tetapi log PDP gagal disimpan.");
      return;
    }
    setInvestigationSignedUrls((current) => ({ ...current, [row.id]: data.signedUrl }));
  }

  const tickets = (queue.data ?? []).filter(({ approval, verification }) => {
    if (statusFilter === "pending" && !["pending", "more_info_needed"].includes(approval.status)) return false;
    if (statusFilter !== "all" && statusFilter !== "pending" && approval.status !== statusFilter) return false;
    if (cityFilter !== "all" && verification.city_id !== cityFilter) return false;
    return true;
  });

  if (!allowed) {
    return (
      <div>
        <PageHeader title="Portal Admin" subtitle="Akses khusus petugas verifikasi." />
        <div className="space-y-4 px-5 py-8">
          <Alert>
            <ShieldAlert className="size-4" aria-hidden />
            <AlertTitle>Akses belum tersedia</AlertTitle>
            <AlertDescription>
              Akun ini belum memiliki peran peninjau identitas. Hubungi pengelola APSSI-BolaID jika Anda memerlukan akses.
            </AlertDescription>
          </Alert>
          <Button asChild variant="outline" className="h-11 w-full">
            <Link to="/profil"><ArrowLeft aria-hidden /> Kembali ke akun</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Review Verifikasi" subtitle="Antrean pemeriksaan identitas Football ID." />
      <div className="space-y-5 px-4 py-5 sm:px-6 lg:px-8">
        <div className="mb-4 grid gap-2 sm:grid-cols-2">
          {identity.roles.some((role: string) => ["platform_super_admin", "apssi_provincial_admin", "apssi_regional_admin"].includes(role)) ? (
            <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
              <div>
                <p className="font-bold text-foreground">Portal Verifikasi Lisensi APSSI</p>
                <p className="text-muted-foreground">Tinjau antrean sertifikat lisensi kepelatihan.</p>
              </div>
              <Button asChild size="sm" variant="outline" className="h-8 gap-1 border-amber-500/40 text-xs text-amber-800 dark:text-amber-300"><Link to="/admin/pelatih">Buka Portal →</Link></Button>
            </div>
          ) : null}

          <div className="flex items-center justify-between rounded-lg border border-blue-500/30 bg-blue-500/10 p-3 text-xs">
            <div>
              <p className="font-bold text-foreground">Portal Panitia Turnamen</p>
              <p className="text-muted-foreground">Kelola screening atlet, jadwal, &amp; skor laga.</p>
            </div>
            <Button asChild size="sm" variant="outline" className="h-8 gap-1 border-blue-500/40 text-xs text-blue-800 dark:text-blue-300"><Link to="/admin/kompetisi">Buka Portal →</Link></Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <UserRoundCheck className="size-4 text-primary" aria-hidden />
            {adminTerritoryLabel(identity.roles, identity.profile?.regency)}
          </div>
          <Link to="/profil" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline">
            <ArrowLeft className="size-4" aria-hidden /> Akun
          </Link>
        </div>

        <div className="flex gap-2 border-b pb-3" role="tablist" aria-label="Ruang kerja admin">
          <Button type="button" size="sm" variant={workspaceTab === "reviews" ? "default" : "outline"} role="tab" aria-selected={workspaceTab === "reviews"} onClick={() => setWorkspaceTab("reviews")}>
            Antrean Verifikasi
          </Button>
          <Button type="button" size="sm" variant={workspaceTab === "sanctions" ? "default" : "outline"} role="tab" aria-selected={workspaceTab === "sanctions"} onClick={() => setWorkspaceTab("sanctions")}>
            Kelola Status &amp; Sanksi Football ID
          </Button>
          {canProcessNameCorrections ? (
            <Button type="button" size="sm" variant={workspaceTab === "corrections" ? "default" : "outline"} role="tab" aria-selected={workspaceTab === "corrections"} onClick={() => setWorkspaceTab("corrections")}>
              Koreksi Nama
            </Button>
          ) : null}
        </div>

        {workspaceTab === "corrections" ? (
          <NameCorrectionReviewPanel queryClient={queryClient} roles={identity.roles} />
        ) : workspaceTab === "sanctions" ? (
          <FootballIdSanctionsPanel
            userId={identity.userId}
            roles={identity.roles}
            regency={identity.profile?.regency}
            onChanged={() => void queryClient.invalidateQueries({ queryKey: ["football-id-sanctions"] })}
          />
        ) : (
          <>

        <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status antrean">
            {([
              ["pending", "Perlu Tindakan"],
              ["approved", "Disetujui"],
              ["rejected", "Ditolak"],
              ["all", "Semua"],
            ] as const).map(([value, label]) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={statusFilter === value ? "default" : "outline"}
                aria-pressed={statusFilter === value}
                onClick={() => setStatusFilter(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          {provincial ? (
            <div className="w-full sm:w-64">
              <Label className="sr-only" htmlFor="admin-city-filter">Filter kabupaten/kota</Label>
              <Select value={cityFilter} onValueChange={setCityFilter}>
                <SelectTrigger id="admin-city-filter" className="h-10 bg-card">
                  <SelectValue placeholder="Semua kabupaten/kota" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua kabupaten/kota</SelectItem>
                  {REGENCIES.map((city) => <SelectItem key={city} value={city}>{city}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </div>

        {queue.isPending ? (
          <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
            <LoaderCircle className="size-5 animate-spin" aria-hidden /> Memuat antrean...
          </div>
        ) : queue.isError ? (
          <Alert variant="destructive">
            <CircleAlert className="size-4" aria-hidden />
            <AlertTitle>Antrean belum dapat dimuat</AlertTitle>
            <AlertDescription className="mt-2 flex flex-wrap items-center justify-between gap-3">
              Periksa koneksi atau kewenangan akun, lalu coba lagi.
              <Button type="button" variant="outline" onClick={() => void queue.refetch()}>Coba lagi</Button>
            </AlertDescription>
          </Alert>
        ) : tickets.length === 0 ? (
          <div className="rounded-lg border border-dashed px-5 py-12 text-center">
            <FileCheck2 className="mx-auto size-8 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-semibold">Tidak ada pengajuan pada filter ini</p>
            <p className="mt-1 text-sm text-muted-foreground">Antrean akan diperbarui saat ada pengajuan baru.</p>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {tickets.map((ticket) => (
              <QueueCard
                key={ticket.approval.id}
                ticket={ticket}
                canInvestigate={canInvestigateDuplicate(identity.roles, ticket.approval.target_scope as IdentityApprovalScope)}
                onOpen={() => {
                  setSelectedId(ticket.approval.id);
                  setSignedUrl(null);
                  setGuardianProofUrl(null);
                  setChildIdentityValid(false);
                  setChildNameMatchesProof(false);
                  setRejecting(false);
                  setNotes("");
                }}
                onInvestigate={() => {
                  setSelectedId(ticket.approval.id);
                  setInvestigationId(ticket.verification.id);
                  setSelectedConflictId(null);
                  setResolutionAction("");
                  setResolutionJustification("");
                }}
              />
            ))}
          </div>
        )}
          </>
        )}
      </div>

      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) closeReview();
        }}
      >
        {selected ? (
          <DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Lembar Tinjauan Identitas</DialogTitle>
              <DialogDescription>Periksa data dan dokumen sebelum menetapkan keputusan.</DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 sm:grid-cols-2">
              <Detail label="Nama lengkap" value={selected.verification.full_name} />
              <Detail label="Tanggal lahir" value={format(new Date(`${selected.verification.birth_date}T00:00:00`), "d MMMM yyyy", { locale: id })} />
              <Detail label="Jenis dokumen" value={documentLabels[selected.verification.document_type] ?? selected.verification.document_type} />
              <Detail label="Kabupaten/kota" value={selected.verification.city_id} />
              <Detail label="Tanggal pengajuan" value={format(new Date(selected.verification.created_at), "d MMMM yyyy, HH:mm", { locale: id })} />
              <Detail label="Status" value={approvalStatusLabel(selected.approval.status)} />
            </div>

            {selectedMinor ? (
              <section className="space-y-4 rounded-lg border border-sky-900/20 bg-sky-50/70 p-4" aria-label="Data safeguarding atlet anak">
                <div className="flex items-center gap-2 text-sm font-bold text-sky-950">
                  <ShieldAlert className="size-4" aria-hidden /> Perlindungan Anak (&lt; 18 Tahun)
                </div>
                {childSafeguarding.isPending ? (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><LoaderCircle className="size-4 animate-spin" aria-hidden /> Memuat data perwalian...</p>
                ) : childSafeguarding.isError ? (
                  <Alert variant="destructive"><CircleAlert className="size-4" aria-hidden /><AlertTitle>Data perwalian tidak dapat dimuat</AlertTitle><AlertDescription>Pastikan tiket dan wilayah admin berwenang.</AlertDescription></Alert>
                ) : childSafeguarding.data?.guardian ? (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Detail label="Nama wali" value={childSafeguarding.data.guardian.full_name} />
                      <Detail label="Hubungan" value={guardianRelationshipLabel(childSafeguarding.data.guardian.relationship)} />
                      <Detail label="Nomor telepon wali" value={childSafeguarding.data.guardian.phone} />
                      <Detail label="Status verifikasi wali" value={childSafeguarding.data.guardian.verification_status === "verified" ? "Terverifikasi" : childSafeguarding.data.guardian.verification_status === "rejected" ? "Ditolak" : "Menunggu pemeriksaan"} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button asChild type="button" size="sm" variant="outline">
                        <a href={`tel:${childSafeguarding.data.guardian.phone}`}>Hubungi wali</a>
                      </Button>
                      <Button asChild type="button" size="sm" variant="outline">
                        <a href={whatsappPhoneHref(childSafeguarding.data.guardian.phone)} target="_blank" rel="noreferrer">WhatsApp wali</a>
                      </Button>
                      {childSafeguarding.data.guardian.family_card_file_path ? (
                        <Button type="button" size="sm" variant="outline" disabled={guardianProofMutation.isPending} onClick={() => guardianProofMutation.mutate(childSafeguarding.data!.guardian!.family_card_file_path!)}>
                          <Eye aria-hidden /> {guardianProofMutation.isPending ? "Menyiapkan tautan..." : "Buka bukti keluarga (60 detik)"}
                        </Button>
                      ) : null}
                    </div>
                    {guardianProofUrl && childSafeguarding.data.guardian.family_card_file_path ? (
                      childSafeguarding.data.guardian.family_card_file_path.toLowerCase().endsWith(".pdf") ? (
                        <iframe title="Pratinjau bukti hubungan keluarga" src={guardianProofUrl} sandbox="allow-scripts allow-same-origin" className="h-[45dvh] w-full rounded-md border bg-white" />
                      ) : (
                        <img src={guardianProofUrl} alt="Pratinjau bukti hubungan keluarga" className="max-h-[45dvh] w-full rounded-md border bg-white object-contain" />
                      )
                    ) : null}
                    <p className="flex items-start gap-2 text-sm font-medium text-emerald-900">
                      <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                      {childSafeguarding.data.consent?.status === "granted"
                        ? `Persetujuan Wali Sah Diberikan pada ${format(new Date(childSafeguarding.data.consent.granted_at), "d MMMM yyyy, HH:mm", { locale: id })} · ${childSafeguarding.data.consent.terms_version}`
                        : "Persetujuan wali belum tercatat."}
                    </p>
                    <div className="space-y-3 border-t border-sky-900/15 pt-3">
                      <label className="flex items-start gap-3 text-sm">
                        <input type="checkbox" checked={childIdentityValid} onChange={(event) => setChildIdentityValid(event.target.checked)} className="mt-1 size-4 shrink-0 accent-primary" />
                        <span>Dokumen identitas anak valid.</span>
                      </label>
                      <label className="flex items-start gap-3 text-sm">
                        <input type="checkbox" checked={childNameMatchesProof} onChange={(event) => setChildNameMatchesProof(event.target.checked)} className="mt-1 size-4 shrink-0 accent-primary" />
                        <span>Nama anak tertera pada Kartu Keluarga / Akta yang dilampirkan wali.</span>
                      </label>
                    </div>
                  </>
                ) : (
                  <Alert variant="destructive"><CircleAlert className="size-4" aria-hidden /><AlertTitle>Data wali belum tersedia</AlertTitle><AlertDescription>Pengajuan minor tidak dapat disetujui sebelum data perwalian dan persetujuan tersedia.</AlertDescription></Alert>
                )}
              </section>
            ) : null}

            {duplicateQuery.data && duplicateQuery.data.length > 0 ? (
              <Alert variant="destructive">
                <CircleAlert className="size-4" aria-hidden />
                <AlertTitle>Potensi duplikat terdeteksi</AlertTitle>
                <AlertDescription>
                  Hash dokumen cocok dengan {duplicateQuery.data.length} pengajuan lain. Nomor dokumen tidak ditampilkan.
                </AlertDescription>
              </Alert>
            ) : null}
            {duplicateQuery.isError ? (
              <Alert variant="destructive">
                <CircleAlert className="size-4" aria-hidden />
                <AlertTitle>Pemeriksaan duplikasi gagal</AlertTitle>
                <AlertDescription>Data duplikasi belum dapat diperiksa. Coba muat ulang lembar tinjauan.</AlertDescription>
              </Alert>
            ) : null}

            <section className="space-y-3 border-y py-4" aria-label="Pratinjau dokumen privat">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold">Dokumen identitas</h3>
                  <p className="text-xs text-muted-foreground">Tautan pratinjau berlaku maksimal 60 detik.</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-10"
                  disabled={signedUrlMutation.isPending}
                  onClick={() => signedUrlMutation.mutate(selected.verification.document_file_path)}
                >
                  {signedUrlMutation.isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Eye aria-hidden />}
                  Lihat dokumen privat
                </Button>
              </div>
              {signedUrl ? (
                selected.verification.document_file_path.toLowerCase().endsWith(".pdf") ? (
                  <iframe title="Pratinjau dokumen identitas" src={signedUrl} sandbox="allow-scripts allow-same-origin" className="h-[55dvh] w-full rounded-md border bg-muted" />
                ) : (
                  <img src={signedUrl} alt="Pratinjau dokumen identitas" className="max-h-[55dvh] w-full rounded-md border bg-muted object-contain" />
                )
              ) : null}
            </section>

            {selected.approval.target_scope === "platform" ? (
              <section className="space-y-3">
                <h3 className="text-sm font-semibold">Penugasan instansi</h3>
                <p className="text-sm text-muted-foreground">Pilih instansi yang akan memeriksa pengajuan ini. Penugasan hanya dapat dilakukan Admin Platform.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button
                    type="button"
                    className="min-h-11"
                    disabled={assignMutation.isPending}
                    onClick={() => assignMutation.mutate({ approvalId: selected.approval.id, organization: "pssi" })}
                  >
                    Tugaskan ke PSSI
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    disabled={assignMutation.isPending}
                    onClick={() => assignMutation.mutate({ approvalId: selected.approval.id, organization: "apssi" })}
                  >
                    Tugaskan ke APSSI
                  </Button>
                </div>
              </section>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="review-notes">Catatan tinjauan</Label>
                  <Textarea id="review-notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} placeholder="Catatan internal (opsional)" />
                </div>
                {rejecting ? (
                  <div className="space-y-2">
                    <Label htmlFor="rejection-reason">Alasan penolakan</Label>
                    <Textarea
                      id="rejection-reason"
                      value={rejectionReason}
                      onChange={(event) => setRejectionReason(event.target.value)}
                      maxLength={500}
                      placeholder="Contoh: Foto KTP buram"
                      required
                    />
                    <Button
                      type="button"
                      variant="destructive"
                      className="min-h-11 w-full"
                      disabled={!selectedReviewAllowed || reviewMutation.isPending || !!rejectionReasonError(rejectionReason)}
                      onClick={() => reviewMutation.mutate({ decision: "rejected", reason: rejectionReason.trim() })}
                    >
                      {reviewMutation.isPending ? "Menyimpan..." : "Kirim penolakan"}
                    </Button>
                  </div>
                ) : null}
                {duplicateQuery.data?.length && !canApproveDuplicate(identity.roles, selected.approval.target_scope as IdentityApprovalScope) ? (
                  <Alert variant="destructive">
                    <ShieldAlert className="size-4" aria-hidden />
                    <AlertTitle>Persetujuan memerlukan Admin Provinsi</AlertTitle>
                    <AlertDescription>Hanya Admin Provinsi yang berwenang menyetujui akun berpotensi duplikat. Silakan klik Eskalasi ke Provinsi.</AlertDescription>
                  </Alert>
                ) : null}
                <DialogFooter className="gap-2 sm:flex-wrap">
                  {!rejecting ? (
                    <Button
                      type="button"
                      className="min-h-11"
                      disabled={!selectedReviewAllowed || duplicateQuery.isPending || reviewMutation.isPending || duplicateQuery.isError || (!!duplicateQuery.data?.length && !canApproveDuplicate(identity.roles, selected.approval.target_scope as IdentityApprovalScope)) || (selectedMinor && (childSafeguarding.isPending || childSafeguarding.isError || !childSafeguarding.data?.guardian || childSafeguarding.data.consent?.status !== "granted" || !childIdentityValid || !childNameMatchesProof))}
                      onClick={() => setConfirmApproval(true)}
                    >
                      <Check aria-hidden /> Setujui &amp; Terbitkan Football ID
                    </Button>
                  ) : null}
                  {!rejecting ? (
                    <Button type="button" variant="destructive" className="min-h-11" onClick={() => setRejecting(true)}>
                      Tolak Verifikasi
                    </Button>
                  ) : null}
                  {canEscalateApproval(identity.roles, selected.approval.target_scope as IdentityApprovalScope) ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      disabled={!selectedReviewAllowed || reviewMutation.isPending}
                      onClick={() => reviewMutation.mutate({ decision: "escalated" })}
                    >
                      Eskalasi ke Provinsi
                    </Button>
                  ) : null}
                </DialogFooter>
              </>
            )}
          </DialogContent>
        ) : null}
      </Dialog>

      <Dialog
        open={!!investigationId}
        onOpenChange={(open) => {
          if (!open) closeInvestigation();
        }}
      >
        <DialogContent className="max-h-[92dvh] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Lembar Investigasi Duplikasi</DialogTitle>
            <DialogDescription>Bandingkan pengajuan dan akun yang memiliki hash dokumen sama. Dokumen hanya tersedia melalui tautan sementara.</DialogDescription>
          </DialogHeader>
          {investigation.isPending ? (
            <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
              <LoaderCircle className="size-5 animate-spin" aria-hidden /> Memuat data investigasi...
            </div>
          ) : investigation.isError ? (
            <Alert variant="destructive">
              <CircleAlert className="size-4" aria-hidden />
              <AlertTitle>Investigasi tidak dapat dimuat</AlertTitle>
              <AlertDescription>Periksa penugasan instansi dan kewenangan Admin Provinsi.</AlertDescription>
            </Alert>
          ) : (() => {
            const current = investigation.data?.find((row) => row.case_kind === "current");
            const conflictRows = (investigation.data ?? []).filter((row) => row.case_kind === "conflict");
            const conflict = conflictRows.find((row) => row.id === selectedConflictId) ?? conflictRows[0];
            return current ? (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  {[current, conflict].map((row, index) => row ? (
                    <section key={row.id} className="space-y-3 rounded-lg border p-4" aria-label={index === 0 ? "Pengajuan baru" : "Akun eksisting"}>
                      <h3 className="text-sm font-bold">{index === 0 ? "Pengajuan Baru" : "Akun Eksisting"}</h3>
                      <Detail label="Nama lengkap" value={row.full_name} />
                      <Detail label="Tanggal lahir" value={format(new Date(`${row.birth_date}T00:00:00`), "d MMMM yyyy", { locale: id })} />
                      <Detail label="Asal kota" value={row.city_id} />
                      <Detail label="Jenis dokumen" value={documentLabels[row.document_type] ?? row.document_type} />
                      <Detail label="Status" value={approvalStatusLabel(row.status)} />
                      {row.football_id_code ? <Detail label="Football ID" value={row.football_id_code} /> : null}
                      <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                        <Button type="button" size="sm" variant="outline" disabled={!row.document_file_path} onClick={() => void createInvestigationSignedUrl(row)}>
                          <Eye aria-hidden /> Buat tautan dokumen 60 detik
                        </Button>
                        {investigationSignedUrls[row.id] ? (
                          <a className="text-sm font-semibold text-primary underline" href={investigationSignedUrls[row.id]} target="_blank" rel="noreferrer">Buka dokumen</a>
                        ) : null}
                      </div>
                    </section>
                  ) : <section key="no-conflict" className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Tidak ditemukan akun lama terverifikasi dengan hash yang sama.</section>)}
                </div>
                {conflictRows.length > 1 ? (
                  <div className="space-y-2">
                    <Label htmlFor="conflict-account">Pilih akun lama yang akan dibandingkan</Label>
                    <Select value={selectedConflictId ?? conflictRows[0]?.id ?? ""} onValueChange={setSelectedConflictId}>
                      <SelectTrigger id="conflict-account" className="min-h-11 w-full"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {conflictRows.map((row) => <SelectItem key={row.id} value={row.id}>{row.full_name} · {row.city_id}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
                {conflict ? (
                  <section className="space-y-3 border-t pt-4">
                    <h3 className="text-sm font-bold">Putusan Resolusi</h3>
                    <div className="space-y-2">
                      <Label htmlFor="resolution-action">Tindakan</Label>
                      <Select value={resolutionAction} onValueChange={setResolutionAction}>
                        <SelectTrigger id="resolution-action" className="min-h-11 w-full"><SelectValue placeholder="Pilih tindakan resolusi" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="reject_duplicate">Tolak Pengajuan Baru (Duplikat Ilegal)</SelectItem>
                          <SelectItem value="replace_and_archive_old" disabled={conflict.status !== "verified"}>Ganti Akun Lama</SelectItem>
                          <SelectItem value="confirm_both_valid_exception" disabled={conflict.status !== "verified"}>Keduanya Sah (Kasus Khusus)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {resolutionAction === "replace_and_archive_old" ? (
                      <Alert variant="destructive"><ShieldAlert className="size-4" aria-hidden /><AlertTitle>Akun lama akan diarsipkan</AlertTitle><AlertDescription>Verifikasi lama akan ditandai ditolak dan Football ID lama ditangguhkan; data serta auditnya tetap tersimpan.</AlertDescription></Alert>
                    ) : null}
                    <div className="space-y-2">
                      <Label htmlFor="resolution-justification">Catatan Berita Acara Investigasi</Label>
                      <Textarea id="resolution-justification" value={resolutionJustification} onChange={(event) => setResolutionJustification(event.target.value)} maxLength={2000} placeholder="Uraikan bukti, pertimbangan, dan dasar putusan (minimal 10 karakter)." />
                    </div>
                    <Button type="button" className="min-h-11 w-full" variant={resolutionAction === "replace_and_archive_old" ? "destructive" : "default"} disabled={!resolutionAction || !!officialReasonError(resolutionJustification) || resolutionMutation.isPending} onClick={() => resolutionMutation.mutate()}>
                      {resolutionMutation.isPending ? "Menyimpan putusan..." : "Simpan Putusan Investigasi"}
                    </Button>
                  </section>
                ) : null}
              </>
            ) : null;
          })()}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmApproval} onOpenChange={setConfirmApproval}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Setujui verifikasi identitas?</AlertDialogTitle>
            <AlertDialogDescription>
              Identitas akan ditandai terverifikasi dan Football ID pemohon diaktifkan dalam satu transaksi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={reviewMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                setConfirmApproval(false);
                reviewMutation.mutate({ decision: "approved" });
              }}
            >
              Ya, setujui
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function NameCorrectionReviewPanel({
  queryClient,
  roles,
}: {
  queryClient: ReturnType<typeof useQueryClient>;
  roles: readonly string[];
}) {
  const [documentUrls, setDocumentUrls] = useState<Record<string, string>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [notes, setNotes] = useState("");

  const corrections = useQuery({
    queryKey: ["name-corrections-admin", roles.join(",")],
    queryFn: async (): Promise<NameCorrectionRow[]> => {
      const { data, error } = await rpcClient
        .from("name_correction_requests")
        .select("id,user_id,current_name,requested_name,reason,legal_document_file_path,status,created_at")
        .in("status", ["pending", "under_review"])
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as NameCorrectionRow[];
    },
  });

  const documentMutation = useMutation({
    mutationFn: async (row: NameCorrectionRow) => {
      const { data, error } = await supabase.storage
        .from("identity-documents")
        .createSignedUrl(row.legal_document_file_path, 60);
      if (error || !data?.signedUrl) throw new Error("Dokumen hukum tidak tersedia.");
      const { error: logError } = await rpcClient.rpc("log_sensitive_data_access", {
        _target_user_id: row.user_id,
        _access_type: "audit_review",
        _resource_path: row.legal_document_file_path,
        _access_reason: "Verifikasi Bukti Koreksi Nama Hukum",
        _metadata: { request_id: row.id, expires_seconds: 60 },
      });
      if (logError) throw logError;
      return { id: row.id, url: data.signedUrl };
    },
    onSuccess: ({ id, url }) => setDocumentUrls((current) => ({ ...current, [id]: url })),
    onError: (error) => toast.error(error instanceof Error ? error.message : "Dokumen hukum gagal dibuka."),
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ row, decision }: { row: NameCorrectionRow; decision: "approved" | "rejected" }) => {
      if (decision === "rejected" && rejectionReason.trim().length < 10) {
        throw new Error("Alasan penolakan koreksi nama minimal 10 karakter.");
      }
      const { error } = await rpcClient.rpc("review_name_correction_request", {
        _request_id: row.id,
        _decision: decision,
        _notes: notes.trim() || null,
        _rejection_reason: decision === "rejected" ? rejectionReason.trim() : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Keputusan koreksi nama tersimpan.");
      setRejectingId(null);
      setRejectionReason("");
      setNotes("");
      void queryClient.invalidateQueries({ queryKey: ["name-corrections-admin"] });
      corrections.refetch();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Keputusan koreksi nama gagal disimpan."),
  });

  return (
    <div className="space-y-3">
      {corrections.isPending ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" aria-hidden /> Memuat antrean koreksi nama...</p>
      ) : corrections.isError ? (
        <Alert variant="destructive"><CircleAlert className="size-4" aria-hidden /><AlertTitle>Antrean belum dapat dimuat</AlertTitle><AlertDescription>{corrections.error.message}</AlertDescription></Alert>
      ) : corrections.data?.length === 0 ? (
        <div className="rounded-lg border border-dashed px-5 py-10 text-center text-sm text-muted-foreground">Tidak ada permohonan koreksi nama aktif.</div>
      ) : corrections.data?.map((row) => (
        <section key={row.id} className="space-y-4 rounded-lg border bg-card p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><p className="text-xs text-muted-foreground">Nama Lama</p><p className="font-semibold">{row.current_name}</p></div>
            <div><p className="text-xs text-muted-foreground">Nama Baru</p><p className="font-bold text-primary">{row.requested_name}</p></div>
          </div>
          <Detail label="Alasan perubahan" value={row.reason} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={documentMutation.isPending} onClick={() => documentMutation.mutate(row)}>
              <Eye className="size-4" aria-hidden /> Lihat Dokumen Hukum
            </Button>
            {documentUrls[row.id] ? (
              row.legal_document_file_path.toLowerCase().endsWith(".pdf") ? (
                <iframe title="Pratinjau dokumen koreksi nama" src={documentUrls[row.id]} sandbox="allow-scripts allow-same-origin" className="h-[45dvh] w-full rounded-md border" />
              ) : (
                <img src={documentUrls[row.id]} alt="Pratinjau dokumen koreksi nama" className="max-h-[45dvh] w-full rounded-md border object-contain" />
              )
            ) : null}
          </div>
          {rejectingId === row.id ? (
            <div className="space-y-2">
              <Label htmlFor={`correction-rejection-${row.id}`}>Alasan penolakan</Label>
              <Textarea id={`correction-rejection-${row.id}`} value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} maxLength={500} />
            </div>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor={`correction-notes-${row.id}`}>Catatan peninjau</Label>
            <Textarea id={`correction-notes-${row.id}`} value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={reviewMutation.isPending} onClick={() => reviewMutation.mutate({ row, decision: "approved" })}>
              Setujui Koreksi Nama
            </Button>
            {rejectingId === row.id ? (
              <Button type="button" size="sm" variant="destructive" disabled={reviewMutation.isPending || rejectionReason.trim().length < 10} onClick={() => reviewMutation.mutate({ row, decision: "rejected" })}>
                Kirim Penolakan
              </Button>
            ) : (
              <Button type="button" size="sm" variant="destructive" onClick={() => setRejectingId(row.id)}>Tolak Permohonan</Button>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

function FootballIdSanctionsPanel({
  userId,
  roles,
  regency,
  onChanged,
}: {
  userId: string;
  roles: readonly string[];
  regency: string | null | undefined;
  onChanged: () => void;
}) {
  const [query, setQuery] = useState("");
  const [pendingAction, setPendingAction] = useState<{
    row: SanctionSearchRow;
    status: FootballIdTargetStatus;
  } | null>(null);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const results = useQuery({
    queryKey: ["football-id-sanctions", userId, query.trim()],
    enabled: query.trim().length >= 2,
    queryFn: async (): Promise<SanctionSearchRow[]> => {
      const { data, error } = await rpcClient.rpc("search_football_ids", { _query: query.trim() });
      if (error) throw error;
      return (data ?? []) as SanctionSearchRow[];
    },
  });
  const sanction = useMutation({
    mutationFn: async () => {
      if (!pendingAction) throw new Error("Pilih Football ID terlebih dahulu.");
      const reasonError = officialReasonError(reason);
      if (reasonError) throw new Error(reasonError);
      if (!canManageFootballIdStatus(roles, regency, pendingAction.status, pendingAction.row.regency, pendingAction.row.institution)) {
        throw new Error("Akun ini tidak berwenang mengelola Football ID tersebut.");
      }
      const { error } = await rpcClient.rpc("manage_football_id_status", {
        _football_id: pendingAction.row.id,
        _target_status: pendingAction.status,
        _reason: reason.trim(),
        _notes: notes.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Status Football ID berhasil diperbarui dan dicatat.");
      setPendingAction(null);
      setReason("");
      setNotes("");
      await results.refetch();
      onChanged();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Status belum dapat diperbarui."),
  });

  return (
    <section className="space-y-4" aria-label="Kelola status dan sanksi Football ID">
      <div className="space-y-2">
        <Label htmlFor="football-id-search">Cari berdasarkan kode Football ID atau nama pemegang</Label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input id="football-id-search" value={query} onChange={(event) => setQuery(event.target.value)} className="min-h-11 pl-9" placeholder="BID-2026-... atau nama" autoComplete="off" />
        </div>
        <p className="text-xs text-muted-foreground">Pencarian dibatasi oleh kewenangan lembaga dan wilayah akun admin.</p>
      </div>
      {query.trim().length < 2 ? (
        <p className="border-t py-5 text-sm text-muted-foreground">Masukkan minimal dua karakter untuk mencari Football ID.</p>
      ) : results.isPending ? (
        <div className="flex min-h-24 items-center justify-center gap-2 text-sm text-muted-foreground" role="status"><LoaderCircle className="size-4 animate-spin" aria-hidden /> Mencari Football ID...</div>
      ) : results.isError ? (
        <Alert variant="destructive"><CircleAlert className="size-4" aria-hidden /><AlertTitle>Pencarian gagal</AlertTitle><AlertDescription>Periksa akses dan koneksi, lalu coba lagi.</AlertDescription></Alert>
      ) : results.data?.length ? (
        <div className="divide-y border-y">
          {results.data.map((row) => {
            const canSuspend = ["active", "pending"].includes(row.status) && canManageFootballIdStatus(roles, regency, "suspended", row.regency, row.institution);
            const canRevoke = row.status !== "revoked" && canManageFootballIdStatus(roles, regency, "revoked", row.regency, row.institution);
            const canReactivate = row.status === "suspended" && canManageFootballIdStatus(roles, regency, "active", row.regency, row.institution);
            return (
              <article key={row.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{row.full_name}</p>
                  <p className="font-mono text-sm text-muted-foreground">{row.code}</p>
                  <p className="text-xs text-muted-foreground">{row.institution.toUpperCase()} · {row.regency ?? "Wilayah belum diatur"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-sm px-2 py-1 text-xs font-semibold ${footballIdStatusTone(row.status)}`}>{footballIdStatusLabel(row.status)}</span>
                  {canSuspend ? <Button type="button" size="sm" variant="outline" onClick={() => setPendingAction({ row, status: "suspended" })}><Ban aria-hidden /> Tangguhkan</Button> : null}
                  {canRevoke ? <Button type="button" size="sm" variant="destructive" onClick={() => setPendingAction({ row, status: "revoked" })}><ShieldAlert aria-hidden /> Cabut ID</Button> : null}
                  {canReactivate ? <Button type="button" size="sm" onClick={() => setPendingAction({ row, status: "active" })}><RotateCcw aria-hidden /> Reaktivasi</Button> : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="border-y py-5 text-sm text-muted-foreground">Tidak ada Football ID dalam cakupan pencarian ini.</p>
      )}

      <Dialog open={!!pendingAction} onOpenChange={(open) => {
        if (!open) {
          setPendingAction(null);
          setReason("");
          setNotes("");
        }
      }}>
        {pendingAction ? (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{pendingAction.status === "revoked" ? "Cabut Football ID secara permanen?" : pendingAction.status === "suspended" ? "Tangguhkan Football ID?" : "Aktifkan kembali Football ID?"}</DialogTitle>
              <DialogDescription>{pendingAction.row.full_name} · {pendingAction.row.code}</DialogDescription>
            </DialogHeader>
            {pendingAction.status === "revoked" ? (
              <Alert variant="destructive"><ShieldAlert className="size-4" aria-hidden /><AlertTitle>Pencabutan bersifat permanen</AlertTitle><AlertDescription>ID yang dicabut tidak dapat direaktivasi. Pastikan keputusan dan berita acara telah disahkan.</AlertDescription></Alert>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="sanction-reason">Alasan resmi (wajib, minimal 10 karakter)</Label>
              <Textarea id="sanction-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} placeholder="Contoh: Investigasi sanksi disiplin atau pemalsuan dokumen." />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sanction-notes">Catatan tambahan</Label>
              <Textarea id="sanction-notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} placeholder="Nomor berita acara atau catatan internal (opsional)." />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPendingAction(null)}>Batal</Button>
              <Button type="button" variant={pendingAction.status === "revoked" ? "destructive" : "default"} disabled={!!officialReasonError(reason) || sanction.isPending} onClick={() => sanction.mutate()}>
                {sanction.isPending ? "Menyimpan..." : pendingAction.status === "revoked" ? "Ya, cabut permanen" : pendingAction.status === "suspended" ? "Konfirmasi penangguhan" : "Konfirmasi reaktivasi"}
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </section>
  );
}

function footballIdStatusLabel(status: string): string {
  if (status === "active") return "Aktif";
  if (status === "suspended") return "Ditangguhkan";
  if (status === "revoked") return "Dicabut";
  return "Menunggu aktivasi";
}

function footballIdStatusTone(status: string): string {
  if (status === "active") return "bg-emerald-100 text-emerald-800";
  if (status === "suspended") return "bg-amber-100 text-amber-900";
  if (status === "revoked") return "bg-red-100 text-red-800";
  return "bg-muted text-muted-foreground";
}

function QueueCard({ ticket, onOpen, onInvestigate, canInvestigate }: { ticket: ReviewTicket; onOpen: () => void; onInvestigate: () => void; canInvestigate: boolean }) {
  const duplicates = useQuery({
    ...duplicateAlertsQuery(ticket.verification.id),
    enabled: ticket.approval.status === "pending",
  });
  const age = calculateAge(ticket.verification.birth_date);
  const isCentral = ticket.approval.target_scope === "platform";

  return (
    <article className="rounded-lg border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-semibold">{ticket.verification.full_name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {documentLabels[ticket.verification.document_type] ?? ticket.verification.document_type} · {ticket.verification.city_id}
          </p>
        </div>
        <span className="shrink-0 rounded-sm bg-muted px-2 py-1 text-xs font-medium">{approvalStatusLabel(ticket.approval.status)}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {age < 18 ? <span className="inline-flex items-center gap-1 rounded-sm bg-sky-950 px-2 py-1 text-xs font-bold text-amber-100"><ShieldAlert className="size-3.5" aria-hidden /> Data Atlet Anak (&lt; 18 Thn)</span> : null}
        {duplicates.data?.length ? <span className="rounded-sm bg-red-600 px-2 py-1 text-xs font-bold text-white">Potensi Duplikat</span> : null}
        {duplicates.isError ? <span className="rounded-sm bg-destructive/10 px-2 py-1 text-xs font-semibold text-destructive">Duplikasi belum diperiksa</span> : null}
        {isCentral ? <span className="rounded-sm bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">Menunggu penugasan</span> : null}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <span className="text-xs text-muted-foreground">
          Diajukan {format(new Date(ticket.verification.created_at), "d MMM yyyy", { locale: id })}
        </span>
        <div className="flex flex-wrap gap-2">
          {canInvestigate && duplicates.data?.length ? (
            <Button type="button" size="sm" variant="destructive" onClick={onInvestigate}>
              <Search aria-hidden /> Buka Investigasi Duplikasi
            </Button>
          ) : null}
          <Button type="button" size="sm" variant="outline" onClick={onOpen}>
            <Eye aria-hidden /> {isCentral ? "Tinjau & tugaskan" : "Tinjau"}
          </Button>
        </div>
      </div>
    </article>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-sm font-medium">{value}</p>
    </div>
  );
}

function guardianRelationshipLabel(relationship: string): string {
  if (relationship === "father") return "Ayah Kandung";
  if (relationship === "mother") return "Ibu Kandung";
  return "Wali Sah yang Ditetapkan Hukum";
}

function whatsappPhoneHref(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const international = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${international}`;
}

function approvalStatusLabel(status: string): string {
  if (status === "pending") return "Perlu tindakan";
  if (status === "approved") return "Disetujui";
  if (status === "rejected") return "Ditolak";
  if (status === "more_info_needed") return "Perlu informasi";
  return status;
}

function childSafeguardingQuery(playerId: string) {
  return {
    queryKey: ["child-safeguarding-review", playerId],
    queryFn: async () => {
      const [guardian, consent] = await Promise.all([
        rpcClient.from("player_guardians").select("id,full_name,relationship,phone,family_card_file_path,verification_status").eq("player_id", playerId).eq("is_primary", true).maybeSingle(),
        rpcClient.from("consents").select("id,status,relationship,terms_version,granted_at,consent_metadata").eq("user_id", playerId).eq("consent_type", "child_safeguarding_guardian_consent").order("granted_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (guardian.error) throw guardian.error;
      if (consent.error) throw consent.error;
      return {
        guardian: guardian.data as GuardianReviewRecord | null,
        consent: consent.data as ChildConsentRecord | null,
      };
    },
  };
}