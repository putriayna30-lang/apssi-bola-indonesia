import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { Building2 } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { myIdentityQuery } from "@/lib/me";
import { idStatusLabel, orgKindLabel } from "@/lib/labels";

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
  const fid = data.footballId;
  const status = fid ? idStatusLabel[fid.status] : undefined;
  const verifyUrl = fid && typeof window !== "undefined" ? `${window.location.origin}/verifikasi?id=${fid.code}` : "";
  const name = data.profile?.full_name || "Lengkapi nama Anda";

  return (
    <div>
      <PageHeader title="Football ID Saya" subtitle="Tunjukkan QR ini untuk verifikasi." />
      <div className="px-5 pt-5">
        {fid ? (
          <div className="overflow-hidden rounded-3xl bg-card shadow-card">
            <div className="bg-hero px-5 py-4 text-primary-foreground">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-primary-foreground/70">APSSI-BolaID · Sulawesi Selatan</p>
              <p className="mt-2 truncate text-xl font-bold">{name}</p>
              <p className="font-mono text-sm text-primary-foreground/85">{fid.code}</p>
            </div>
            <div className="flex flex-col items-center gap-4 p-6">
              <div className="rounded-2xl border p-3">
                <QRCodeSVG value={verifyUrl} size={176} />
              </div>
              {status ? (
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.tone}`}>{status.label}</span>
              ) : null}
              {fid.status === "pending" ? (
                <div className="space-y-3 text-center">
                  <p className="text-xs text-muted-foreground">
                    ID Anda akan aktif setelah identitas diverifikasi oleh organisasi yang berwenang.
                  </p>
                  <Link to="/verifikasi-identitas" className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold text-accent underline-offset-4 hover:underline">
                    Ajukan verifikasi identitas
                  </Link>
                </div>
              ) : null}
            </div>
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
