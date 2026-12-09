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
import { Textarea } from "@/components/ui/textarea";
import { myIdentityQuery } from "@/lib/me";
import { canReviewRefereeLicense, formatRefereeLicenseLabel } from "@/lib/referee-management";

const rpcClient = supabase as unknown as SupabaseClient;

export const Route = createFileRoute("/_authenticated/admin/wasit")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myIdentityQuery),
  component: RefereeVerificationPage,
  head: () => ({ meta: [{ title: "Verifikasi Lisensi Wasit PSSI — Admin" }] }),
});

function RefereeVerificationPage() {
  const identity = Route.useLoaderData();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"pending" | "verified" | "rejected">("pending");
  const [selected, setSelected] = useState<any>(null);
  const [actionDialog, setActionDialog] = useState<"verified" | "rejected" | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const allowed = canReviewRefereeLicense(identity.roles);
  const queue = useQuery({
    queryKey: ["referee-verification-queue", activeTab],
    enabled: allowed,
    queryFn: async () => {
      const { data, error } = await rpcClient.rpc("get_referee_verification_queue", { _status: activeTab });
      if (error) throw error;
      return data ?? [];
    },
  });

  const openCertificate = async (ticket: any) => {
    try {
      setPreviewLoading(true);
      setSelected(ticket);
      const { data: signed, error } = await supabase.storage
        .from("referee-certificates")
        .createSignedUrl(ticket.certificate_file_path, 60);
      if (error || !signed?.signedUrl) throw new Error("Gagal mengambil berkas sertifikat.");

      const { error: logError } = await rpcClient.rpc("log_sensitive_data_access", {
        _target_user_id: ticket.referee_user_id,
        _access_type: "audit_review",
        _resource_path: ticket.certificate_file_path,
        _access_reason: "Verifikasi keabsahan lisensi wasit PSSI",
        _metadata: { license_id: ticket.license_id },
      });
      if (logError) throw logError;
      setPreviewUrl(signed.signedUrl);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal membuka sertifikat.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const reviewMutation = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error("Pilih tiket lisensi terlebih dahulu.");
      if (actionDialog === "rejected" && rejectionReason.trim().length < 5) {
        throw new Error("Alasan penolakan minimal 5 karakter.");
      }
      const { error } = await rpcClient.rpc("review_referee_license", {
        _license_id: selected.license_id,
        _action: actionDialog,
        _rejection_reason: actionDialog === "rejected" ? rejectionReason.trim() : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(actionDialog === "verified" ? "Lisensi wasit diverifikasi." : "Lisensi wasit ditolak.");
      setActionDialog(null);
      setSelected(null);
      setRejectionReason("");
      setPreviewUrl(null);
      void queryClient.invalidateQueries({ queryKey: ["referee-verification-queue"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Keputusan verifikasi gagal disimpan."),
  });

  if (!allowed) {
    return (
      <div className="p-4">
        <PageHeader title="Akses Ditolak" />
        <div className="mt-8 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive">
          <ShieldAlert className="mx-auto mb-2 size-8" />
          <p className="font-bold">Wewenang Eksklusif Komite Wasit PSSI</p>
          <p className="mt-1 text-xs">Admin APSSI tidak dapat meninjau lisensi wasit PSSI.</p>
          <Button asChild variant="outline" className="mt-4"><Link to="/admin">Kembali ke Command Center</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4">
      <PageHeader title="Verifikasi Lisensi Wasit PSSI" subtitle="Komite Wasit Sulawesi Selatan" />
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <Button asChild variant="outline" size="sm"><Link to="/admin">← Command Center</Link></Button>
        <Button asChild variant="outline" size="sm"><Link to="/admin/pelatih">Lisensi Pelatih</Link></Button>
        <Button asChild variant="outline" size="sm"><Link to="/admin/kompetisi">Kompetisi</Link></Button>
      </div>

      <div className="mt-4 overflow-x-auto pb-2 no-scrollbar">
        <div className="inline-flex min-w-full gap-1 rounded-lg bg-muted p-1 text-xs">
          {(["pending", "verified", "rejected"] as const).map((tab) => (
            <button key={tab} type="button" onClick={() => { setActiveTab(tab); setPreviewUrl(null); }} className={`min-w-32 flex-1 rounded-md px-3 py-2 font-medium ${activeTab === tab ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
              {tab === "pending" ? "Menunggu Peninjauan" : tab === "verified" ? "Terverifikasi" : "Ditolak"}
            </button>
          ))}
        </div>
      </div>

      {previewUrl ? (
        <div className="mt-4 rounded-lg border bg-card p-3">
          <div className="mb-2 flex items-center justify-between"><p className="text-xs font-bold">Pratinjau Sertifikat · berlaku 60 detik</p><Button variant="ghost" size="sm" onClick={() => setPreviewUrl(null)}>Tutup</Button></div>
          <iframe title="Pratinjau sertifikat wasit" src={previewUrl} className="h-[55dvh] w-full rounded-md border bg-muted" sandbox="allow-scripts allow-same-origin" />
        </div>
      ) : null}

      <div className="mt-4 space-y-3">
        {queue.isPending ? (
          <p className="py-8 text-center text-xs text-muted-foreground">Memuat antrean wasit...</p>
        ) : queue.data?.length ? queue.data.map((ticket: any) => (
          <div key={ticket.license_id} className="space-y-3 rounded-lg border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-bold">{ticket.full_name}</p>
                <p className="text-xs text-muted-foreground">{ticket.email} · {ticket.regency ?? "Sulawesi Selatan"}</p>
                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-primary"><Award className="size-3.5" />{formatRefereeLicenseLabel(ticket.license_level)}</p>
                <p className="text-[11px] text-muted-foreground">No. {ticket.certificate_number} · Terbit {new Date(`${ticket.issued_date}T00:00:00`).toLocaleDateString("id-ID")}</p>
              </div>
              <Badge variant={ticket.license_status === "verified" ? "default" : ticket.license_status === "rejected" ? "destructive" : "secondary"}>
                {ticket.license_status === "verified" ? "Terverifikasi" : ticket.license_status === "rejected" ? "Ditolak" : "Menunggu"}
              </Badge>
            </div>
            {ticket.rejection_reason ? <p className="rounded border border-destructive/20 bg-destructive/5 p-2 text-xs text-destructive">Alasan: {ticket.rejection_reason}</p> : null}
            <div className="flex flex-wrap gap-2 border-t pt-3">
              <Button variant="outline" size="sm" disabled={previewLoading} onClick={() => void openCertificate(ticket)}><Eye className="mr-1 size-3.5" />Pratinjau Sertifikat</Button>
              {ticket.license_status === "pending" ? (
                <>
                  <Button size="sm" onClick={() => { setSelected(ticket); setActionDialog("verified"); }}><Check className="mr-1 size-3.5" />Setujui</Button>
                  <Button variant="destructive" size="sm" onClick={() => { setSelected(ticket); setRejectionReason(""); setActionDialog("rejected"); }}><X className="mr-1 size-3.5" />Tolak</Button>
                </>
              ) : null}
            </div>
          </div>
        )) : <p className="rounded-lg border border-dashed p-8 text-center text-xs text-muted-foreground">Tidak ada antrean pada tab ini.</p>}
      </div>

      <Dialog open={actionDialog !== null} onOpenChange={(open) => { if (!open) setActionDialog(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{actionDialog === "verified" ? "Setujui Lisensi Wasit" : "Tolak Lisensi Wasit"}</DialogTitle>
            <DialogDescription>{actionDialog === "verified" ? "Keputusan akan memperbarui status wasit dan menerbitkan nomor registrasi PSSI." : "Tuliskan alasan penolakan yang dapat diaudit."}</DialogDescription>
          </DialogHeader>
          {actionDialog === "rejected" ? (
            <div className="space-y-2"><label className="text-sm font-medium" htmlFor="referee-rejection">Alasan penolakan</label><Textarea id="referee-rejection" value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} /></div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialog(null)}>Batal</Button>
            <Button variant={actionDialog === "rejected" ? "destructive" : "default"} disabled={reviewMutation.isPending} onClick={() => reviewMutation.mutate()}>{reviewMutation.isPending ? "Memproses..." : actionDialog === "verified" ? "Setujui Lisensi" : "Tolak Lisensi"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
