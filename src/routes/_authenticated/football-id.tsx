import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Building2, ChevronRight, Copy, Download, LoaderCircle, Printer, RefreshCw } from "lucide-react";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DigitalFootballCard, DigitalFootballCardPrintPreview } from "@/components/card/DigitalFootballCard";
import { supabase } from "@/integrations/supabase/client";
import { myIdentityQuery } from "@/lib/me";
import { orgKindLabel } from "@/lib/labels";
import { buildVerificationUrl, type DynamicQrPayload } from "@/lib/digital-card";
import { downloadKtaPdf } from "@/lib/kta-pdf-export";
import { ONBOARDING_PERSONAS, type OnboardingPersona } from "@/lib/onboarding";

const rpcClient = supabase as unknown as SupabaseClient;

function dynamicQrTokenQuery(userId: string) {
  return queryOptions({
    queryKey: ["my-dynamic-qr-token", userId],
    queryFn: async (): Promise<DynamicQrPayload> => {
      const { data, error } = await rpcClient.rpc("get_my_dynamic_qr_token");
      if (error) throw error;
      return data as unknown as DynamicQrPayload;
    },
    refetchInterval: (query) => {
      const current = query.state.data;
      if (!current) return false;
      if (current.status !== "active") return 30_000;
      return Math.max(1000, current.expires_in * 1000);
    },
    refetchIntervalInBackground: true,
  });
}

export const Route = createFileRoute("/_authenticated/football-id")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myIdentityQuery),
  head: () => ({
    meta: [
      { title: "Football ID Saya — APSSI-BolaID" },
      { name: "description", content: "Kartu identitas digital sepakbola Anda." },
      { property: "og:title", content: "Football ID Saya" },
      { property: "og:description", content: "Kartu identitas digital sepakbola." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MyId,
});

function MyId() {
  const { data } = useSuspenseQuery(myIdentityQuery);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fid = data.footballId;
  const [printOpen, setPrintOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [selectedPersona, setSelectedPersona] = useState<OnboardingPersona | null>(null);
  const [submittingPersona, setSubmittingPersona] = useState(false);
  const tokenQuery = useQuery({
    ...dynamicQrTokenQuery(data.userId),
    enabled: Boolean(fid),
  });
  const cardStatus = tokenQuery.data?.status ?? fid?.status ?? "pending";
  const active = cardStatus === "active";
  const origin = typeof window === "undefined" ? "https://apssi-bola.id" : window.location.origin;
  const staticVerificationUrl = fid ? buildVerificationUrl(origin, fid.code) : "";
  const token = tokenQuery.data?.status === "active" ? tokenQuery.data : null;
  const dynamicVerificationUrl = token?.token && token.window !== null
    ? buildVerificationUrl(origin, fid?.code ?? token.code, token)
    : null;
  const organizationNames = data.memberships
    .filter((membership) => membership.status === "active" && membership.organizations?.name)
    .map((membership) => membership.organizations!.name);

  async function exportPdf() {
    if (!fid) return;
    setExportingPdf(true);
    try {
      await downloadKtaPdf({
        fullName: data.profile?.full_name || "Lengkapi nama Anda",
        code: fid.code,
        status: cardStatus,
        issuedAt: fid.issued_at,
        verifiedAt: data.identityVerification?.verified_at ?? null,
        organizationNames,
        staticVerificationUrl,
        avatarUrl: data.profile?.avatar_url ?? null,
      });
      const { error } = await rpcClient.rpc("log_sensitive_data_access", {
        _target_user_id: data.userId,
        _access_type: "export_card_pdf",
        _resource_path: `football-id/${fid.code}`,
        _access_reason: "Unduh PDF KTA resmi",
        _metadata: { format: "CR80", dpi: 300, pages: 2 },
      });
      if (error) throw error;
      toast.success("PDF KTA 300 DPI berhasil diunduh.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "PDF KTA gagal dibuat.");
    } finally {
      setExportingPdf(false);
    }
  }

  async function handleSelectPersona(persona: OnboardingPersona) {
    setSelectedPersona(persona);
    setSubmittingPersona(true);
    try {
      const { data: result, error } = await rpcClient.rpc("select_user_persona", {
        _persona: persona,
      });
      if (error) throw error;
      toast.success("Peran berhasil dipilih!");
      await queryClient.invalidateQueries({ queryKey: ["me", "identity"] });
      const target = (result as { redirect_route?: string } | null)?.redirect_route || "/football-id";
      void navigate({ to: target });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menyimpan peran.");
    } finally {
      setSubmittingPersona(false);
    }
  }

  async function copyVerificationLink() {
    if (!fid) return;
    const url = dynamicVerificationUrl ?? staticVerificationUrl;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link verifikasi berhasil disalin.");
    } catch {
      toast.error("Link tidak dapat disalin. Salin alamat halaman verifikasi secara manual.");
    }
  }

  return (
    <div>
      <PageHeader title="Football ID Saya" subtitle="Kartu identitas digital resmi." />
      <div className="px-5 pt-5">
        {data.roles.length === 0 && (
          <div className="mb-5 rounded-2xl border border-primary/20 bg-primary/5 p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">1</span>
              <h3 className="font-bold text-foreground">Tentukan Peran Utama Anda</h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Selamat datang di ekosistem sepakbola Sulawesi Selatan. Pilih peran Anda untuk membuka fitur dan formulir yang sesuai.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ONBOARDING_PERSONAS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => void handleSelectPersona(item.key)}
                  disabled={submittingPersona}
                  className="flex min-h-28 flex-col items-start justify-between rounded-xl border border-border/80 bg-card p-3.5 text-left transition hover:border-primary/50 hover:bg-accent/50 focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary">{item.badge}</span>
                    {submittingPersona && selectedPersona === item.key ? <LoaderCircle className="size-4 animate-spin text-muted-foreground" /> : <ChevronRight className="size-4 text-muted-foreground" />}
                  </div>
                  <h4 className="mt-1 text-sm font-bold text-foreground">{item.title}</h4>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
                </button>
              ))}
            </div>
          </div>
        )}
        {fid ? (
          <div className="space-y-4">
            <DigitalFootballCard
              fullName={data.profile?.full_name || "Lengkapi nama Anda"}
              avatarUrl={data.profile?.avatar_url ?? null}
              code={fid.code}
              status={cardStatus}
              issuedAt={fid.issued_at}
              verifiedAt={data.identityVerification?.verified_at ?? null}
              organizationNames={organizationNames}
              dynamicVerificationUrl={dynamicVerificationUrl}
              staticVerificationUrl={staticVerificationUrl}
              expiresIn={token?.expires_in ?? 0}
            />
            {tokenQuery.isError ? (
              <Alert variant="destructive"><AlertTitle>QR live belum dapat dimuat</AlertTitle><AlertDescription>Periksa koneksi, lalu segarkan QR. Jangan gunakan tangkapan layar untuk verifikasi pertandingan.</AlertDescription></Alert>
            ) : null}
            {fid.status === "pending" ? (
              <div className="rounded-lg border border-warning/40 bg-warning/10 p-4">
                <p className="text-sm font-semibold">ID provisional · Menunggu verifikasi</p>
                <p className="mt-1 text-sm text-muted-foreground">QR hanya menampilkan status pendaftaran dan belum berlaku untuk pertandingan.</p>
                <Link to="/verifikasi-identitas" className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-accent underline-offset-4 hover:underline">Ajukan verifikasi identitas</Link>
              </div>
            ) : null}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Button type="button" variant="outline" className="min-h-11 gap-2" onClick={() => void copyVerificationLink()}>
                <Copy className="size-4" aria-hidden /> Salin Link Verifikasi Publik
              </Button>
              <Button type="button" variant="outline" className="min-h-11 gap-2" onClick={() => setPrintOpen(true)}>
                <Printer className="size-4" aria-hidden /> Cetak / Unduh KTA
              </Button>
              {active ? (
                <Button type="button" className="min-h-11 gap-2" disabled={tokenQuery.isFetching} onClick={() => void tokenQuery.refetch()}>
                  {tokenQuery.isFetching ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}
                  Segarkan QR Sekarang
                </Button>
              ) : null}
            </div>
            <Dialog open={printOpen} onOpenChange={setPrintOpen}>
              <DialogContent className="max-h-[92dvh] max-w-4xl overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Pratinjau KTA cetak · ID-1 / CR80</DialogTitle>
                  <DialogDescription>Ukuran 85,6 × 54 mm. QR cetak membuka verifikasi status publik; gunakan QR live di aplikasi untuk pemeriksaan pertandingan.</DialogDescription>
                </DialogHeader>
                <DigitalFootballCardPrintPreview
                  fullName={data.profile?.full_name || "Lengkapi nama Anda"}
                  avatarUrl={data.profile?.avatar_url ?? null}
                  code={fid.code}
                  status={cardStatus}
                  issuedAt={fid.issued_at}
                  verifiedAt={data.identityVerification?.verified_at ?? null}
                  organizationNames={organizationNames}
                  dynamicVerificationUrl={null}
                  staticVerificationUrl={staticVerificationUrl}
                  expiresIn={0}
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setPrintOpen(false)}>Tutup</Button>
                  <Button type="button" variant="outline" className="gap-2" disabled={exportingPdf} onClick={() => void exportPdf()}>
                    {exportingPdf ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
                    {exportingPdf ? "Menyiapkan PDF…" : "Unduh PDF KTA Resmi (300 DPI)"}
                  </Button>
                  <Button type="button" className="gap-2" onClick={() => window.print()}><Printer className="size-4" aria-hidden /> Cetak Browser</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Football ID belum tersedia.</p>
        )}

        <h2 className="mt-8 text-base font-bold">Organisasi saya</h2>
        {data.memberships.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
            Belum tergabung di organisasi.{" "}
            <Link to="/organisasi" className="font-semibold text-accent">Lihat direktori</Link>
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.memberships.map((m) => (
              <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-card p-4">
                <Building2 className="size-5 shrink-0 text-accent" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{m.organizations?.name}</p>
                  <p className="text-xs text-muted-foreground">{orgKindLabel[m.organizations?.kind ?? ""] ?? ""} · {m.status === "pending" ? "Menunggu persetujuan" : m.status}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
