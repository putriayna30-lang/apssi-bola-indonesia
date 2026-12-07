import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { idStatusLabel } from "@/lib/labels";
import type { Database } from "@/integrations/supabase/types";

type VerifyResult = {
  code: string;
  status: Database["public"]["Enums"]["football_id_status"];
  issued_at: string | null;
  verified_at: string | null;
  display_name: string | null;
  avatar_url: string | null;
  organization_name: string | null;
  is_live_token_valid: boolean;
  verification_mode: string;
  scanned_at: string;
};
type VerifySearch = { id?: string; token?: string; window?: number };
const rpcClient = supabase as unknown as SupabaseClient;

const verifyQuery = (code: string, token?: string, window?: number) =>
  queryOptions({
    queryKey: ["verify-v2", code, token ?? "", window ?? null],
    queryFn: async () => {
      if (!code) return null;
      const { data, error } = await rpcClient.rpc("verify_football_id_v2", {
        _code: code,
        _token: token ?? null,
        _window: window ?? null,
      });
      if (error) throw error;
      return (data?.[0] as VerifyResult | undefined) ?? null;
    },
  });

export const Route = createFileRoute("/verifikasi")({
  validateSearch: (s: Record<string, unknown>): VerifySearch => {
    const rawId = s["id"];
    const rawToken = s["token"];
    const rawWindow = s["w"];
    const id = typeof rawId === "string" && rawId.length > 0 ? rawId.slice(0, 40).toUpperCase() : undefined;
    const token = typeof rawToken === "string" && /^[a-f0-9]{24}$/i.test(rawToken) ? rawToken.toLowerCase() : undefined;
    const parsedWindow = typeof rawWindow === "number" ? rawWindow : typeof rawWindow === "string" && /^\d{1,15}$/.test(rawWindow) ? Number(rawWindow) : undefined;
    const window = parsedWindow !== undefined && Number.isSafeInteger(parsedWindow) ? parsedWindow : undefined;
    return { ...(id ? { id } : {}), ...(token ? { token } : {}), ...(window !== undefined ? { window } : {}) };
  },
  loaderDeps: ({ search }) => ({ id: search.id ?? "", token: search.token, window: search.window }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(verifyQuery(deps.id, deps.token, deps.window)),
  head: () => ({
    meta: [
      { title: "Verifikasi Football ID — APSSI-BolaID" },
      { name: "description", content: "Periksa keaslian dan status Football ID APSSI-BolaID." },
      { property: "og:title", content: "Verifikasi Football ID" },
      { property: "og:description", content: "Periksa keaslian dan status Football ID." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Verify,
});

function Verify() {
  const { id, token, window } = Route.useSearch();
  const navigate = useNavigate({ from: "/verifikasi" });
  const [value, setValue] = useState(id ?? "");
  const { data } = useSuspenseQuery(verifyQuery(id ?? "", token, window));
  const status = data ? idStatusLabel[data.status] : undefined;
  const scanTime = data?.scanned_at
    ? new Intl.DateTimeFormat("id-ID", { timeStyle: "medium" }).format(new Date(data.scanned_at))
    : null;

  return (
    <div>
      <PageHeader title="Verifikasi Football ID" subtitle="Scan QR atau masukkan kode ID." />
      <form
        className="flex gap-2 px-5 pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          void navigate({ search: value.trim() ? { id: value.trim().toUpperCase() } : {} });
        }}
      >
        <Input
          aria-label="Kode Football ID"
          placeholder="BID-2026-XXXXXXXX"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="h-12 uppercase"
        />
        <Button type="submit" className="h-12 px-5">Cek</Button>
      </form>

      <div className="px-5 pt-6">
        {id && !data ? (
          <div className="flex gap-3 rounded-2xl border border-destructive/30 bg-card p-5">
            <ShieldAlert className="size-6 shrink-0 text-destructive" aria-hidden />
            <div>
              <p className="font-bold">ID tidak ditemukan</p>
              <p className="text-sm text-muted-foreground">Periksa kembali kode yang dimasukkan.</p>
            </div>
          </div>
        ) : null}
        {data && status ? (
          <div className="space-y-4 rounded-lg bg-card p-5 shadow-card">
            {data.is_live_token_valid ? (
              <div role="status" className="flex items-start gap-3 rounded-md bg-emerald-700 px-4 py-3 text-sm font-bold text-white">
                <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
                <div>
                  <p>VERIFIKASI LIVE BERHASIL — QR Otentik &amp; Valid (Bukan Screenshot).</p>
                  {scanTime ? <p className="mt-1 text-xs font-medium text-white/85">Waktu verifikasi: {scanTime}</p> : null}
                </div>
              </div>
            ) : data.verification_mode === "expired_dynamic_qr" ? (
              <div role="alert" className="flex items-start gap-3 rounded-md bg-amber-100 px-4 py-3 text-sm font-semibold text-amber-950">
                <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
                <p>QR Dinamis Telah Kedaluwarsa. Minta atlet membuka aplikasi APSSI-BolaID secara langsung untuk memindai QR terkini.</p>
              </div>
            ) : data.status === "suspended" || data.status === "revoked" ? (
              <div role="alert" className="flex items-start gap-3 rounded-md bg-red-700 px-4 py-3 text-sm font-bold text-white">
                <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
                <p>Football ID ini {data.status === "suspended" ? "ditangguhkan" : "dicabut"} dan tidak dapat digunakan untuk verifikasi pertandingan.</p>
              </div>
            ) : null}
            <div className="flex items-center gap-3">
              {data.avatar_url ? <img src={data.avatar_url} alt="" className="size-12 shrink-0 rounded-full border object-cover" /> : <ShieldCheck className="size-7 shrink-0 text-success" aria-hidden />}
              <div className="min-w-0">
                <p className="font-mono text-sm font-bold">{data.code}</p>
                <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.tone}`}>
                  {status.label}
                </span>
              </div>
            </div>
            {data.display_name ? (
              <p className="mt-4 text-sm">Pemegang: <span className="font-semibold">{data.display_name}</span></p>
            ) : null}
            {data.organization_name ? <p className="text-sm">Organisasi: <span className="font-semibold">{data.organization_name}</span></p> : null}
            {data.verified_at ? <p className="text-xs text-muted-foreground">Tanggal verifikasi: {new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(data.verified_at))}</p> : null}
            <p className="mt-3 text-xs text-muted-foreground">
              Verifikasi status diperbarui saat dipindai. Informasi kontak dan identitas hukum tidak ditampilkan.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
