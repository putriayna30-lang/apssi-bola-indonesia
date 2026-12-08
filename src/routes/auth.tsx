import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, KeyRound, LoaderCircle, Lock, Mail, ShieldCheck, User } from "lucide-react";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { SupabaseClient } from "@supabase/supabase-js";
import { determinePostLoginRoute, sanitizeRedirectPath, validateEmail, validateFullName, validatePassword, validatePasswordConfirmation } from "@/lib/auth-helpers";

const rpcClient = supabase as unknown as SupabaseClient;

async function resolveUserRedirect(userId: string, requestedRedirect?: string): Promise<string> {
  try {
    const [rolesRes, membershipsRes] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("organization_memberships").select("status,organizations(kind)").eq("user_id", userId),
    ]);
    if (rolesRes.error) throw rolesRes.error;
    if (membershipsRes.error) throw membershipsRes.error;

    const roles = (rolesRes.data ?? []).map((role) => role.role);
    const memberships = (membershipsRes.data ?? []) as Array<{
      status: string;
      organizations: { kind?: string } | null;
    }>;
    return determinePostLoginRoute({
      roles,
      memberships,
      ...(requestedRedirect !== undefined ? { explicitRedirect: requestedRedirect } : {}),
    });
  } catch {
    return sanitizeRedirectPath(requestedRedirect);
  }
}

type AuthSearch = { redirect?: string | undefined };

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): AuthSearch => {
    const raw = search["redirect"];
    return { redirect: typeof raw === "string" ? raw : undefined };
  },
  head: () => ({
    meta: [
      { title: "Masuk & Registrasi Akun — APSSI-BolaID" },
      { name: "description", content: "Portal resmi masuk dan pendaftaran akun ekosistem sepakbola Sulawesi Selatan." },
      { property: "og:title", content: "Masuk & Registrasi Akun — APSSI-BolaID" },
      { property: "og:description", content: "Portal resmi masuk dan pendaftaran akun sepakbola Sulawesi Selatan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();

  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState<string | null>(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [regFullName, setRegFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [pdpConsent, setPdpConsent] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSubmitting, setForgotSubmitting] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryConfirm, setRecoveryConfirm] = useState("");
  const [recoverySubmitting, setRecoverySubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const redirectSession = async (userId: string) => {
      const path = await resolveUserRedirect(userId, search.redirect);
      if (active) await navigate({ to: path as never, replace: true });
    };
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void redirectSession(data.session.user.id);
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryOpen(true);
        return;
      }
      if (event === "SIGNED_IN" && session) {
        queueMicrotask(() => void redirectSession(session.user.id));
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [navigate, search.redirect]);

  async function handleOAuth(provider: "google") {
    setBusy(provider);
    const redirectUrl = `${window.location.origin}/auth${search.redirect ? `?redirect=${encodeURIComponent(search.redirect)}` : ""}`;
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: redirectUrl });
    if (result.error) {
      toast.error("Gagal masuk dengan Akun Google. Silakan coba lagi.");
      setBusy(null);
    }
  }

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    const emailError = validateEmail(loginEmail);
    if (emailError) { toast.error(emailError); return; }
    if (!loginPassword) { toast.error("Kata sandi wajib diisi."); return; }

    setBusy("email-login");
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail.trim(), password: loginPassword });
      if (error) throw error;
      toast.success("Berhasil masuk.");
      const path = await resolveUserRedirect(data.user.id, search.redirect);
      await navigate({ to: path as never, replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Email atau kata sandi tidak cocok.");
    } finally {
      setBusy(null);
    }
  }

  async function handleRegister(event: FormEvent) {
    event.preventDefault();
    const nameError = validateFullName(regFullName);
    if (nameError) { toast.error(nameError); return; }
    const emailError = validateEmail(regEmail);
    if (emailError) { toast.error(emailError); return; }
    const passwordError = validatePassword(regPassword);
    if (passwordError) { toast.error(passwordError); return; }
    const confirmationError = validatePasswordConfirmation(regPassword, regConfirmPassword);
    if (confirmationError) { toast.error(confirmationError); return; }
    if (!pdpConsent) { toast.error("Anda wajib menyetujui pemrosesan data pribadi sesuai UU PDP."); return; }

    setBusy("email-register");
    try {
      const { data: signUpData, error } = await supabase.auth.signUp({
        email: regEmail.trim(),
        password: regPassword,
        options: { data: { full_name: regFullName.trim() } },
      });
      if (error) throw error;
      if (signUpData.session) {
        const { error: consentError } = await rpcClient.rpc("record_auth_consent", { _consent_type: "data_processing", _terms_version: "v1.0" });
        if (consentError) throw consentError;
        toast.success("Pendaftaran berhasil. Selamat datang di APSSI-BolaID!");
        const path = await resolveUserRedirect(signUpData.session.user.id, search.redirect);
        await navigate({ to: path as never, replace: true });
      } else {
        toast.success("Akun berhasil dibuat! Silakan periksa inbox email Anda untuk verifikasi.");
        setAuthTab("login");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Pendaftaran gagal. Silakan coba kembali.");
    } finally {
      setBusy(null);
    }
  }

  async function handleSendResetPassword() {
    const emailError = validateEmail(forgotEmail);
    if (emailError) { toast.error(emailError); return; }
    setForgotSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim(), { redirectTo: `${window.location.origin}/auth` });
      if (error) throw error;
      toast.success("Tautan pemulihan kata sandi telah dikirim ke email Anda.");
      setForgotOpen(false);
      setForgotEmail("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengirimkan tautan pemulihan sandi.");
    } finally {
      setForgotSubmitting(false);
    }
  }

  async function handleUpdateRecoveryPassword() {
    const passwordError = validatePassword(recoveryPassword);
    if (passwordError) { toast.error(passwordError); return; }
    const confirmationError = validatePasswordConfirmation(recoveryPassword, recoveryConfirm);
    if (confirmationError) { toast.error(confirmationError); return; }
    setRecoverySubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: recoveryPassword });
      if (error) throw error;
      toast.success("Kata sandi berhasil diperbarui. Silakan gunakan sandi baru.");
      setRecoveryOpen(false);
      setRecoveryPassword("");
      setRecoveryConfirm("");
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        const path = await resolveUserRedirect(data.user.id, search.redirect);
        await navigate({ to: path as never, replace: true });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Pembaruan kata sandi gagal.");
    } finally {
      setRecoverySubmitting(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <ArrowLeft className="size-3.5 text-accent" />
            Kembali ke Beranda
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-[10px] font-bold text-success">
            <ShieldCheck className="size-3" />
            PORTAL RESMI SULSEL
          </span>
        </div>
      </header>

      <div className="flex flex-1 flex-col justify-center px-4 py-8 sm:px-6">
        <div className="mx-auto w-full max-w-sm sm:max-w-md">
          <div className="flex flex-col items-center text-center">
            <div className="flex items-center justify-center gap-3">
              <img src="/images/logo_pssi.png" alt="Asprov PSSI Sulsel" className="h-12 w-auto object-contain sm:h-14" />
              <div className="h-8 w-px bg-border" />
              <img src="/images/logo_apssi.png" alt="APSSI Sulsel" className="h-12 w-auto object-contain sm:h-14" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">APSSI-BolaID</h1>
            <p className="mt-1 text-xs font-medium text-muted-foreground sm:text-sm">Satu Paspor Digital Sepakbola Sulawesi Selatan</p>
          </div>

        <Tabs value={authTab} onValueChange={(value) => setAuthTab(value as "login" | "register")} className="mt-6">
          <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="login">Masuk Akun</TabsTrigger><TabsTrigger value="register">Daftar Baru</TabsTrigger></TabsList>

          <TabsContent value="login" className="mt-4 space-y-4">
            <form onSubmit={handleLogin} className="space-y-3 rounded-2xl border bg-card p-5 shadow-sm">
              <div className="space-y-1.5"><Label htmlFor="login-email">Email Terdaftar</Label><div className="relative"><Mail className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input id="login-email" type="email" placeholder="nama@email.com" className="pl-9" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} required /></div></div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between"><Label htmlFor="login-password">Kata Sandi</Label><button type="button" onClick={() => setForgotOpen(true)} className="text-xs text-accent hover:underline">Lupa sandi?</button></div>
                <div className="relative"><Lock className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input id="login-password" type={showLoginPassword ? "text" : "password"} placeholder="••••••••" className="pl-9 pr-9" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} required /><button type="button" aria-label={showLoginPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} onClick={() => setShowLoginPassword((current) => !current)} className="absolute right-3 top-3 text-muted-foreground hover:text-foreground">{showLoginPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div>
              </div>
              <Button type="submit" className="w-full gap-2 font-bold" disabled={busy !== null}>{busy === "email-login" ? <LoaderCircle className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}Masuk ke Akun</Button>
            </form>
          </TabsContent>

          <TabsContent value="register" className="mt-4 space-y-4">
            <form onSubmit={handleRegister} className="space-y-3 rounded-2xl border bg-card p-5 shadow-sm">
              <div className="space-y-1.5"><Label htmlFor="reg-name">Nama Lengkap (Sesuai KTP / Akte)</Label><div className="relative"><User className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input id="reg-name" type="text" placeholder="Contoh: Muhammad Syahrul" className="pl-9" value={regFullName} onChange={(event) => setRegFullName(event.target.value)} required /></div></div>
              <div className="space-y-1.5"><Label htmlFor="reg-email">Email Aktif</Label><div className="relative"><Mail className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input id="reg-email" type="email" placeholder="nama@email.com" className="pl-9" value={regEmail} onChange={(event) => setRegEmail(event.target.value)} required /></div></div>
              <div className="space-y-1.5"><Label htmlFor="reg-password">Kata Sandi (Min. 8 Karakter)</Label><div className="relative"><Lock className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input id="reg-password" type={showRegPassword ? "text" : "password"} placeholder="Minimal 8 karakter" className="pl-9 pr-9" value={regPassword} onChange={(event) => setRegPassword(event.target.value)} required /><button type="button" aria-label={showRegPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} onClick={() => setShowRegPassword((current) => !current)} className="absolute right-3 top-3 text-muted-foreground hover:text-foreground">{showRegPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div></div>
              <div className="space-y-1.5"><Label htmlFor="reg-confirm">Konfirmasi Kata Sandi</Label><div className="relative"><KeyRound className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input id="reg-confirm" type={showRegPassword ? "text" : "password"} placeholder="Ulangi kata sandi" className="pl-9" value={regConfirmPassword} onChange={(event) => setRegConfirmPassword(event.target.value)} required /></div></div>
              <div className="flex items-start gap-2.5 pt-1"><Checkbox id="pdp-consent" checked={pdpConsent} onCheckedChange={(checked) => setPdpConsent(Boolean(checked))} className="mt-0.5" /><Label htmlFor="pdp-consent" className="text-xs leading-relaxed text-muted-foreground font-normal">Saya menyetujui pemrosesan data pribadi untuk keperluan keabsahan Football ID, pencatatan lisensi, dan partisipasi kompetisi sesuai <strong>UU PDP No. 27/2022</strong>.</Label></div>
              <Button type="submit" className="w-full gap-2 font-bold" disabled={busy !== null || !pdpConsent}>{busy === "email-register" ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />}Daftar &amp; Buat Football ID</Button>
            </form>
          </TabsContent>
        </Tabs>

        <div className="mt-6">
          <div className="relative"><div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div><div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-2 text-muted-foreground">Atau masuk instan dengan</span></div></div>
          <div className="mt-4">
            <Button type="button" variant="outline" className="h-11 w-full gap-2.5 bg-card text-xs font-semibold shadow-sm hover:bg-muted" disabled={busy !== null} onClick={() => void handleOAuth("google")}>
              <svg viewBox="0 0 48 48" className="size-4 shrink-0" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              Masuk dengan Akun Google
            </Button>
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">Satu akun untuk seluruh peran: Pemain, Orang Tua / Wali, Pelatih Berlisensi, Wasit PSSI, atau Pengurus SSB.</p>
        </div>
      </div>

      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}><DialogContent><DialogHeader><DialogTitle>Pemulihan Kata Sandi</DialogTitle><DialogDescription>Masukkan alamat email Anda. Kami akan mengirimkan tautan untuk mengatur ulang kata sandi.</DialogDescription></DialogHeader><div className="space-y-3 py-2"><Label htmlFor="forgot-email">Alamat Email</Label><Input id="forgot-email" type="email" placeholder="nama@email.com" value={forgotEmail} onChange={(event) => setForgotEmail(event.target.value)} /></div><DialogFooter><Button variant="outline" onClick={() => setForgotOpen(false)}>Batal</Button><Button disabled={forgotSubmitting} onClick={() => void handleSendResetPassword()}>{forgotSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : "Kirim Tautan"}</Button></DialogFooter></DialogContent></Dialog>

      <Dialog open={recoveryOpen} onOpenChange={setRecoveryOpen}><DialogContent><DialogHeader><DialogTitle>Buat Kata Sandi Baru</DialogTitle><DialogDescription>Masukkan kata sandi baru untuk akun Anda (minimal 8 karakter).</DialogDescription></DialogHeader><div className="space-y-3 py-2"><div><Label htmlFor="new-pass">Kata Sandi Baru</Label><Input id="new-pass" type="password" placeholder="••••••••" value={recoveryPassword} onChange={(event) => setRecoveryPassword(event.target.value)} /></div><div><Label htmlFor="new-confirm">Ulangi Kata Sandi</Label><Input id="new-confirm" type="password" placeholder="••••••••" value={recoveryConfirm} onChange={(event) => setRecoveryConfirm(event.target.value)} /></div></div><DialogFooter><Button disabled={recoverySubmitting} onClick={() => void handleUpdateRecoveryPassword()}>{recoverySubmitting ? <LoaderCircle className="size-4 animate-spin" /> : "Simpan Kata Sandi Baru"}</Button></DialogFooter></DialogContent></Dialog>
    </div>
  );
}
