import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { idStatusLabel } from "@/lib/labels";

const verifyQuery = (code: string) =>
  queryOptions({
    queryKey: ["verify", code],
    queryFn: async () => {
      if (!code) return null;
      const { data, error } = await supabase.rpc("verify_football_id", { _code: code });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

export const Route = createFileRoute("/verifikasi")({
  validateSearch: (s: Record<string, unknown>): { id?: string } => {
    const v = s["id"];
    return typeof v === "string" && v.length > 0 ? { id: v.slice(0, 40) } : {};
  },
  loaderDeps: ({ search }) => ({ id: search.id ?? "" }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(verifyQuery(deps.id)),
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
  const { id } = Route.useSearch();
  const navigate = useNavigate({ from: "/verifikasi" });
  const [value, setValue] = useState(id ?? "");
  const { data } = useSuspenseQuery(verifyQuery(id ?? ""));
  const status = data ? idStatusLabel[data.status] : undefined;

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
          <div className="rounded-2xl bg-card p-5 shadow-card">
            <div className="flex items-center gap-3">
              <ShieldCheck className="size-7 shrink-0 text-success" aria-hidden />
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
            <p className="mt-3 text-xs text-muted-foreground">
              Hanya informasi minimum yang ditampilkan untuk melindungi data pribadi.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
