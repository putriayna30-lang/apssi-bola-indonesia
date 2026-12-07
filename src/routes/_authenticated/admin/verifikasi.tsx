import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Eye,
  FileCheck2,
  LoaderCircle,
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
  canReviewApproval,
  isProvincialReviewer,
  isReviewAdmin,
  rejectionReasonError,
  type IdentityApprovalScope,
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
  const selected = queue.data?.find((ticket) => ticket.approval.id === selectedId) ?? null;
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
      return data.signedUrl;
    },
    onSuccess: setSignedUrl,
    onError: (error) => toast.error(error instanceof Error ? error.message : "Gagal membuka dokumen."),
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
      const { error } = await rpcClient.rpc("review_identity_verification", {
        _approval_id: selected.approval.id,
        _decision: decision,
        _notes: notes.trim() || null,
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

  function closeReview() {
    setSelectedId(null);
    setSignedUrl(null);
    setConfirmApproval(false);
    setRejecting(false);
    setRejectionReason("");
    setNotes("");
    signedUrlMutation.reset();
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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <UserRoundCheck className="size-4 text-primary" aria-hidden />
            {adminTerritoryLabel(identity.roles, identity.profile?.regency)}
          </div>
          <Link to="/profil" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline">
            <ArrowLeft className="size-4" aria-hidden /> Akun
          </Link>
        </div>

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
                onOpen={() => {
                  setSelectedId(ticket.approval.id);
                  setSignedUrl(null);
                  setRejecting(false);
                  setNotes("");
                }}
              />
            ))}
          </div>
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
                      disabled={!selectedReviewAllowed || duplicateQuery.isPending || reviewMutation.isPending || duplicateQuery.isError || (!!duplicateQuery.data?.length && !canApproveDuplicate(identity.roles, selected.approval.target_scope as IdentityApprovalScope))}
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

function QueueCard({ ticket, onOpen }: { ticket: ReviewTicket; onOpen: () => void }) {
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
        {age < 18 ? <span className="rounded-sm bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">Data Anak (&lt;18 Thn)</span> : null}
        {duplicates.data?.length ? <span className="rounded-sm bg-red-600 px-2 py-1 text-xs font-bold text-white">Potensi Duplikat</span> : null}
        {duplicates.isError ? <span className="rounded-sm bg-destructive/10 px-2 py-1 text-xs font-semibold text-destructive">Duplikasi belum diperiksa</span> : null}
        {isCentral ? <span className="rounded-sm bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">Menunggu penugasan</span> : null}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3">
        <span className="text-xs text-muted-foreground">
          Diajukan {format(new Date(ticket.verification.created_at), "d MMM yyyy", { locale: id })}
        </span>
        <Button type="button" size="sm" variant="outline" onClick={onOpen}>
          <Eye aria-hidden /> {isCentral ? "Tinjau & tugaskan" : "Tinjau"}
        </Button>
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

function approvalStatusLabel(status: string): string {
  if (status === "pending") return "Perlu tindakan";
  if (status === "approved") return "Disetujui";
  if (status === "rejected") return "Ditolak";
  if (status === "more_info_needed") return "Perlu informasi";
  return status;
}