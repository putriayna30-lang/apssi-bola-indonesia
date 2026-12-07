import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Masuk — APSSI-BolaID" },
      { name: "description", content: "Masuk ke APSSI-BolaID." },
      { property: "og:title", content: "Masuk — APSSI-BolaID" },
      { property: "og:description", content: "Masuk ke APSSI-BolaID." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/football-id", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((e, session) => {
      if (e === "SIGNED_IN" && session) void navigate({ to: "/football-id", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function signIn(provider: "google" | "lovable") {
    setBusy(provider);
    const res = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` });
    if (res.error) {
      toast.error("Gagal masuk. Silakan coba lagi.");
      setBusy(null);
    }
  }

  return (
    <div className="flex min-h-[80dvh] flex-col justify-center px-6">
      <img src="/icon.svg" alt="" className="size-16" />
      <h1 className="mt-6 text-2xl font-extrabold tracking-tight">Masuk ke APSSI-BolaID</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Satu akun untuk semua peran Anda: pemain, orang tua, pelatih, wasit, atau pengurus.
      </p>
      <div className="mt-8 space-y-3">
        <Button variant="outline" className="h-12 w-full gap-3 bg-card text-base" disabled={busy !== null} onClick={() => void signIn("google")}>
          <svg viewBox="0 0 48 48" className="size-5" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
          Lanjutkan dengan Google
        </Button>
        <Button variant="outline" className="h-12 w-full gap-3 bg-card text-base" disabled={busy !== null} onClick={() => void signIn("lovable")}>
          <LovableMark className="size-5" />
          Lanjutkan dengan Lovable
        </Button>
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        Dengan masuk, Anda menyetujui pengelolaan data sesuai kebijakan privasi platform. Data anak dilindungi secara khusus.
      </p>
    </div>
  );
}
