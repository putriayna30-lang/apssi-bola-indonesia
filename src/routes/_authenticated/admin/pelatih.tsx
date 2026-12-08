import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Award, Check, Eye, ShieldAlert, X } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { myIdentityQuery } from "@/lib/me";
import { formatCoachLicenseLabel } from "@/lib/coach-management";

const rpcClient = supabase as unknown as SupabaseClient;

export const Route = createFileRoute("/_authenticated/admin/pelatih")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myIdentityQuery),
  head: () => ({
    meta: [
      { title: "Verifikasi Lisensi Pelatih APSSI — Admin" },
      { name: "description", content: "Portal verifikasi sertifikat lisensi kepelatihan APSSI Sulawesi Selatan." },
    ],
  }),
  component: AdminPelatihPage,
});

function AdminPelatihPage() {
  const data = Route.useLoaderData();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"pending" | "verified" | "rejected">("pending");
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [actionDialog, setActionDialog] = useState<"verified" | "rejected" | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [customKtaNumber, setCustomKtaNumber] = useState("");

  const isApssiAdmin = data.roles.some((role: string) =>
    ["platform_super_admin", "apssi_provincial_admin", "apssi_regional_admin"].includes(role),
  );

  const licenseQueue = useQuery({
    queryKey: ["apssi-license-queue", activeTab],
    enabled: isApssiAdmin,
    queryFn: async () => {
      const { data: queue, error } = await rpcClient.rpc("get_apssi_license_verification_queue", { _status: activeTab });
      if (error) throw error;
      return queue ?? [];
    },
  });

  const handleOpenCertificate = async (ticket: any) => {
    try {
      setPreviewLoading(true);
      setSelectedTicket(ticket);
      const { data: signedData, error: signedError } = await supabase.storage
        .from("coach-certificates")
        .createSignedUrl(ticket.certificate_file_path, 60);
      if (signedError || !signedData?.signedUrl) throw new Error("Gagal mengambil berkas sertifikat.");

      const { error: logError } = await rpcClient.rpc("log_sensitive_data_access", {
        _target_user_id: ticket.coach_user_id,
        _access_type: "audit_review",
        _resource_path: ticket.certificate_file_path,
        _access_reason: "Verifikasi keabsahan lisensi kepelatihan APSSI",
        _metadata: { license_id: ticket.license_id },
      });
      if (logError) throw logError;

      setPreviewUrl(signedData.signedUrl);
    } catch (error: any) {
      toast.error(error?.message ?? "Gagal membuka sertifikat.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const reviewMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTicket) throw new Error("Pilih tiket lisensi terlebih dahulu.");
      if (actionDialog === "rejected" && rejectionReason.trim().length < 10) {
        throw new Error("Alasan penolakan wajib diisi minimal 10 karakter.");
      }
      const { data: result, error } = await rpcClient.rpc("review_coach_license", {
        _license_id: selectedTicket.license_id,
        _action: actionDialog,
        _rejection_reason: actionDialog === "rejected" ? rejectionReason.trim() : null,
        _custom_kta_number: actionDialog === "verified" ? customKtaNumber.trim() || null : null,
      });
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      toast.success(actionDialog === "verified" ? "Lisensi pelatih berhasil diverifikasi dan KTA diterbitkan." : "Pengajuan lisensi pelatih ditolak.");
      setActionDialog(null);
      setSelectedTicket(null);
      setRejectionReason("");
      setCustomKtaNumber("");
      void queryClient.invalidateQueries({ queryKey: ["apssi-license-queue"] });
    },
    onError: (error: any) => toast.error(error?.message ?? "Gagal menyimpan keputusan verifikasi."),
  });

  if (!isApssiAdmin) {
    return (
      <div className="p-4">
        <PageHeader title="Akses Ditolak" />
        <div className="mt-8 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive">
          <ShieldAlert className="mx-auto mb-2 size-8" />
          <p className="font-bold">Wewenang Eksklusif Administrator APSSI</p>
          <p className="mt-1 text-xs">Halaman ini hanya dapat diakses oleh Admin APSSI Wilayah/Provinsi dan Super Admin.</p>
          <Button asChild variant="outline" className="mt-4"><Link to="/profil">Kembali ke Profil</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4">
      <PageHeader title="Verifikasi Lisensi APSSI" subtitle="Portal Peninjauan Sertifikat Kepelatihan Sulsel" />

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <Button asChild variant="outline" size="sm" className="h-7 gap-1">
          <Link to="/admin/verifikasi">← Portal Verifikasi Identitas</Link>
        </Button>
        <Button asChild variant="outline" size="sm" className="h-7 gap-1">
          <Link to="/admin/kompetisi">Portal Panitia Turnamen →</Link>
        </Button>
      </div>

      <div className="mt-4 flex gap-1 rounded-lg bg-muted p-1 text-xs">
        {(["pending", "verified", "rejected"] as const).map((tab) => (
          <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={`flex-1 rounded-md py-1.5 font-medium transition-colors ${activeTab === tab ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
            {tab === "pending" ? "Menunggu" : tab === "verified" ? "Disetujui" : "Ditolak"}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {licenseQueue.isPending ? (
          <p className="text-center text-xs text-muted-foreground">Memuat antrean lisensi...</p>
        ) : licenseQueue.data?.length ? (
          licenseQueue.data.map((ticket: any) => (
            <div key={ticket.license_id} className="space-y-2 rounded-lg border bg-card p-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-foreground">{ticket.coach_full_name}</p>
                  <p className="text-muted-foreground">FID: <span className="font-mono text-foreground">{ticket.football_id_code}</span> · {ticket.coach_regency ?? "Sulawesi Selatan"}</p>
                  <p className="mt-1 flex items-center gap-1 font-semibold text-primary"><Award className="size-3.5" aria-hidden /> {formatCoachLicenseLabel(ticket.license_level)}</p>
                  <p className="text-[11px] text-muted-foreground">{ticket.issuing_body} · No: {ticket.certificate_number}</p>
                  <p className="text-[11px] text-muted-foreground">Terbit: {new Date(`${ticket.issued_date}T00:00:00`).toLocaleDateString("id-ID")}{ticket.expiry_date ? ` · Exp: ${new Date(`${ticket.expiry_date}T00:00:00`).toLocaleDateString("id-ID")}` : " · Seumur Hidup"}</p>
                </div>
                <Badge variant={ticket.license_status === "verified" ? "default" : ticket.license_status === "rejected" ? "destructive" : "secondary"} className="shrink-0 text-[10px]">
                  {ticket.license_status === "verified" ? "Terverifikasi" : ticket.license_status === "rejected" ? "Ditolak" : "Menunggu"}
                </Badge>
              </div>
              {ticket.license_rejection_reason ? <p className="rounded border border-destructive/20 bg-destructive/5 p-2 text-destructive">Alasan tolak: {ticket.license_rejection_reason}</p> : null}
              <div className="flex flex-wrap items-center gap-2 border-t pt-1">
                <Button variant="outline" size="sm" className="h-8 gap-1 text-xs" disabled={previewLoading} onClick={() => void handleOpenCertificate(ticket)}>
                  <Eye className="size-3.5" aria-hidden /> Lihat Ijazah / Sertifikat
                </Button>
                {ticket.license_status === "pending" ? (
                  <>
                    <Button size="sm" className="h-8 gap-1 bg-emerald-600 text-xs text-white hover:bg-emerald-700" onClick={() => { setSelectedTicket(ticket); setActionDialog("verified"); }}>
                      <Check className="size-3.5" aria-hidden /> Verifikasi & Terbitkan KTA
                    </Button>
                    <Button variant="destructive" size="sm" className="h-8 gap-1 text-xs" onClick={() => { setSelectedTicket(ticket); setActionDialog("rejected"); }}>
                      <X className="size-3.5" aria-hidden /> Tolak
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          ))
        ) : (
          <p className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">Tidak ada tiket lisensi pada tab ini.</p>
        )}
      </div>

      <Dialog open={Boolean(previewUrl)} onOpenChange={(open) => !open && setPreviewUrl(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Pratinjau Sertifikat Kepelatihan</DialogTitle>
            <DialogDescription>{selectedTicket?.coach_full_name} — {formatCoachLicenseLabel(selectedTicket?.license_level)}</DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-auto rounded-lg border bg-muted/20 p-2">
            {previewUrl?.includes(".pdf") ? <iframe src={previewUrl} title="Sertifikat PDF" className="h-[55vh] w-full rounded border" /> : <img src={previewUrl ?? ""} alt="Sertifikat Lisensi" className="max-h-[55vh] w-full rounded object-contain" />}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setPreviewUrl(null)}>Tutup</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(actionDialog)} onOpenChange={(open) => !open && setActionDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{actionDialog === "verified" ? "Verifikasi Lisensi & Terbitkan KTA" : "Tolak Pengajuan Lisensi"}</DialogTitle>
            <DialogDescription>{selectedTicket?.coach_full_name} — {selectedTicket?.certificate_number}</DialogDescription>
          </DialogHeader>
          {actionDialog === "verified" ? (
            <div className="space-y-3 text-xs">
              <p className="text-muted-foreground">Persetujuan memperbarui lisensi tertinggi, menyematkan peran <strong>coach</strong>, dan menerbitkan KTA APSSI.</p>
              <div className="space-y-1.5"><Label htmlFor="custom-kta">Nomor KTA APSSI (Opsional)</Label><Input id="custom-kta" placeholder="APSSI-SS-2026-XXXX" value={customKtaNumber} onChange={(event) => setCustomKtaNumber(event.target.value)} /></div>
            </div>
          ) : (
            <div className="space-y-2 text-xs"><Label htmlFor="rejection-reason">Alasan Penolakan (Minimal 10 Karakter)</Label><Textarea id="rejection-reason" rows={3} placeholder="Sebutkan alasan penolakan sertifikat..." value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} /></div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialog(null)}>Batal</Button>
            <Button variant={actionDialog === "verified" ? "default" : "destructive"} disabled={reviewMutation.isPending} onClick={() => reviewMutation.mutate()}>
              {reviewMutation.isPending ? "Memproses…" : actionDialog === "verified" ? "Konfirmasi Verifikasi" : "Konfirmasi Tolak"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
