import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { LockKeyhole, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { myIdentityQuery } from "@/lib/me";
import { REGENCIES } from "@/lib/labels";
import { isReviewAdmin } from "@/lib/admin-review";
import { isIdentityProfileLocked, profileNameChangeError } from "@/lib/identity-verification";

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
  const identityLocked = isIdentityProfileLocked({
    verificationStatus: data.identityVerification?.status,
    footballIdStatus: data.footballId?.status,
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
            <p className="text-xs text-muted-foreground">
              Nama lengkap telah dikunci sesuai dokumen resmi. Untuk perubahan nama hukum, hubungi sekretariat PSSI/APSSI.
            </p>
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
    </div>
  );
}
