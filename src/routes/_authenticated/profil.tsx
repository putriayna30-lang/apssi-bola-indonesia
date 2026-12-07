import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { LockKeyhole, LogOut } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { myIdentityQuery } from "@/lib/me";
import { REGENCIES } from "@/lib/labels";
import { isReviewAdmin } from "@/lib/admin-review";
import { isIdentityProfileLocked, profileNameChangeError } from "@/lib/identity-verification";
import { legalCorrectionExtension, nameCorrectionNameError, nameCorrectionReasonError, validateLegalCorrectionFile } from "@/lib/name-correction";

const rpcClient = supabase as unknown as SupabaseClient;

export const Route = createFileRoute("/_authenticated/profil")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myIdentityQuery),
  head: () => ({
    meta: [
      { title: "Akun Saya — APSSI-BolaID" },
      { name: "description", content: "Kelola profil akun APSSI-BolaID." },
      { property: "og:title", content: "Akun Saya" },
      { property: "og:description", content: "Kelola profil akun." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Profile,
});

function Profile() {
  const { data } = useSuspenseQuery(myIdentityQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(data.profile?.full_name ?? "");
  const [phone, setPhone] = useState(data.profile?.phone ?? "");
  const [regency, setRegency] = useState(data.profile?.regency ?? "");
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [requestedName, setRequestedName] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [legalFile, setLegalFile] = useState<File | null>(null);
  const identityLocked = isIdentityProfileLocked({
    verificationStatus: data.identityVerification?.status,
    footballIdStatus: data.footballId?.status,
  });

  const activeCorrection = useQuery({
    queryKey: ["name-correction-active", data.userId],
    enabled: identityLocked,
    queryFn: async () => {
      const { data: request, error } = await rpcClient
        .from("name_correction_requests")
        .select("id,requested_name,status,created_at")
        .eq("user_id", data.userId)
        .in("status", ["pending", "under_review"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return request as { id: string; requested_name: string; status: string; created_at: string } | null;
    },
  });

  const correctionMutation = useMutation({
    mutationFn: async () => {
      const nameError = nameCorrectionNameError(requestedName, data.profile?.full_name ?? "");
      if (nameError) throw new Error(nameError);
      const reasonError = nameCorrectionReasonError(correctionReason);
      if (reasonError) throw new Error(reasonError);
      const fileError = validateLegalCorrectionFile(legalFile);
      if (fileError) throw new Error(fileError);

      const extension = legalCorrectionExtension(legalFile!);
      const path = `legal-corrections/${data.userId}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("identity-documents").upload(path, legalFile!, {
        cacheControl: "3600",
        upsert: false,
        contentType: legalFile!.type,
      });
      if (uploadError) throw new Error("Gagal mengunggah berkas bukti hukum.");

      const { error } = await rpcClient.rpc("submit_name_correction_request", {
        _requested_name: requestedName.trim(),
        _reason: correctionReason.trim(),
        _legal_document_path: path,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Permohonan koreksi nama dikirim.");
      setCorrectionOpen(false);
      setRequestedName("");
      setCorrectionReason("");
      setLegalFile(null);
      void qc.invalidateQueries({ queryKey: ["name-correction-active", data.userId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Permohonan koreksi nama gagal dikirim."),
  });

  const cancelCorrection = useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await rpcClient
        .from("name_correction_requests")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", requestId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Pengajuan koreksi nama dibatalkan.");
      void qc.invalidateQueries({ queryKey: ["name-correction-active", data.userId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Pengajuan belum dapat dibatalkan."),
  });

  const save = useMutation({
    mutationFn: async () => {
      const name = fullName.trim();
      if (name.length < 2) throw new Error("Nama minimal 2 karakter.");
      const nameError = profileNameChangeError({
        currentName: data.profile?.full_name ?? "",
        nextName: name,
        locked: identityLocked,
      });
      if (nameError) throw new Error(nameError);
      if (phone && !/^(\+62|0)8[0-9]{7,12}$/.test(phone.trim())) throw new Error("Format nomor HP tidak valid.");
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: name, phone: phone.trim() || null, regency: regency || null, updated_at: new Date().toISOString() })
        .eq("id", data.userId);
      if (error) throw new Error("Gagal menyimpan profil.");
    },
    onSuccess: () => {
      toast.success("Profil disimpan");
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Gagal menyimpan"),
  });

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div>
      <PageHeader title="Akun Saya" subtitle={data.email} />
      <form
        className="space-y-4 px-5 pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="full_name">Nama lengkap</Label>
            {identityLocked ? (
              <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800">
                <LockKeyhole className="size-3" aria-hidden /> Identitas Terverifikasi
              </span>
            ) : null}
          </div>
          <Input id="full_name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-12 bg-card" maxLength={100} readOnly={identityLocked} />
          {identityLocked ? (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Nama lengkap telah dikunci sesuai dokumen resmi.</p>
              <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => setCorrectionOpen(true)}>
                Ajukan Koreksi Nama Resmi
              </Button>
              {activeCorrection.data ? (
                <div className="rounded-lg border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-950">
                  <p>Permohonan koreksi nama menjadi "{activeCorrection.data.requested_name}" sedang ditinjau oleh Admin Provinsi.</p>
                  <Button type="button" variant="outline" size="sm" className="mt-2" disabled={cancelCorrection.isPending} onClick={() => cancelCorrection.mutate(activeCorrection.data!.id)}>
                    {cancelCorrection.isPending ? "Membatalkan…" : "Batalkan Pengajuan"}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Nomor HP</Label>
          <Input id="phone" inputMode="tel" placeholder="08xxxxxxxxxx" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 bg-card" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="regency">Kabupaten/Kota</Label>
          <Select value={regency} onValueChange={setRegency}>
            <SelectTrigger id="regency" className="h-12 w-full bg-card"><SelectValue placeholder="Pilih kabupaten/kota" /></SelectTrigger>
            <SelectContent>
              {REGENCIES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" className="h-12 w-full" disabled={save.isPending}>
          {save.isPending ? "Menyimpan…" : "Simpan profil"}
        </Button>
      </form>

      <div className="px-5 pt-8">
        <Link to="/verifikasi-identitas" className="flex min-h-12 items-center justify-between rounded-xl border bg-card px-4 text-sm font-semibold text-foreground">
          Verifikasi identitas <span aria-hidden className="text-accent">→</span>
        </Link>
        {isReviewAdmin(data.roles) ? (
          <Link to="/admin/verifikasi" className="mt-3 flex min-h-12 items-center justify-between rounded-xl border border-primary/25 bg-primary/5 px-4 text-sm font-semibold text-foreground">
            Portal Admin &amp; Verifikasi ID <span aria-hidden className="text-primary">→</span>
          </Link>
        ) : null}
        <h2 className="text-sm font-bold">Peran</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {data.roles.length ? data.roles.join(", ") : "Belum ada peran. Peran diberikan melalui persetujuan organisasi."}
        </p>
        <Button variant="outline" className="mt-8 h-12 w-full gap-2 bg-card text-destructive" onClick={() => void signOut()}>
          <LogOut className="size-4" aria-hidden /> Keluar
        </Button>
      </div>

      <Dialog open={correctionOpen} onOpenChange={setCorrectionOpen}>
        <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ajukan Koreksi Nama Resmi</DialogTitle>
            <DialogDescription>Unggah dokumen hukum yang sah untuk ditinjau Admin Provinsi.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="requested_name">Nama Lengkap Baru</Label>
              <Input id="requested_name" value={requestedName} onChange={(event) => setRequestedName(event.target.value)} maxLength={100} className="h-12" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="correction_reason">Alasan Hukum Perubahan Nama</Label>
              <Textarea id="correction_reason" value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} maxLength={1000} className="min-h-28" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="legal_document">Berkas Bukti Hukum</Label>
              <Input id="legal_document" type="file" accept="application/pdf,image/jpeg,image/png" onChange={(event) => setLegalFile(event.target.files?.[0] ?? null)} className="h-12" />
            </div>
            <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
              Perubahan nama hanya dapat disetujui berdasarkan dokumen hukum resmi yang sah.
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCorrectionOpen(false)}>Batal</Button>
            <Button type="button" disabled={correctionMutation.isPending} onClick={() => correctionMutation.mutate()}>
              {correctionMutation.isPending ? "Mengirim…" : "Kirim Permohonan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
