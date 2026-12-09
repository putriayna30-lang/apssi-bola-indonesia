import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  Award,
  Building2,
  CheckCircle2,
  Database,
  FileCheck2,
  Gavel,
  LoaderCircle,
  LockKeyhole,
  Search,
  Settings,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PageHeader } from "@/components/AppShell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { myIdentityQuery } from "@/lib/me";
import { fetchEcosystemMetrics, fetchRecentAuditLogs, fetchRecentDataAccessLogs, DEFAULT_APP_SETTINGS, validateSettingsInput, type EcosystemMetrics, type AppSystemSettings } from "@/lib/superadmin-dashboard";
import { fetchMyRegionalBranchDashboard, fetchRegionalBranchesSummary, getMandateDocumentSignedUrl, grantAdminMandate, revokeAdminMandate, uploadMandateDocument, ADMIN_ROLE_LABELS, type AdminRoleType, type RegionalBranchDashboardData, type RegionalBranchSummary } from "@/lib/governance-mandates";

const rpcClient = supabase as unknown as SupabaseClient;

export const Route = createFileRoute("/_authenticated/admin/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myIdentityQuery),
  head: () => ({ meta: [{ title: "Super Admin Command Center — APSSI-BolaID" }] }),
  component: SuperAdminCommandCenter,
});

function SuperAdminCommandCenter() {
  const data = Route.useLoaderData();
  const isProvincialOrSuper = data.roles.some((role: string) => ["platform_super_admin", "pssi_provincial_admin", "apssi_provincial_admin"].includes(role));
  const isRegionalAdmin = data.roles.some((role: string) => ["pssi_regional_admin", "apssi_regional_admin"].includes(role));
  const canAccess = isProvincialOrSuper || isRegionalAdmin;
  const regionalDashboard = useQuery({
    queryKey: ["my-regional-branch-dashboard", data.userId],
    queryFn: fetchMyRegionalBranchDashboard,
    enabled: isRegionalAdmin && !isProvincialOrSuper,
  });
  const [metrics, setMetrics] = useState<EcosystemMetrics | null>(null);
  const [branches, setBranches] = useState<RegionalBranchSummary[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [accessLogs, setAccessLogs] = useState<any[]>([]);
  const [activeMandates, setActiveMandates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [grantOpen, setGrantOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeId, setRevokeId] = useState("");
  const [revokeReason, setRevokeReason] = useState("");
  const [settings, setSettings] = useState<AppSystemSettings>(DEFAULT_APP_SETTINGS);
  const [grantUserId, setGrantUserId] = useState("");
  const [grantOrganizationId, setGrantOrganizationId] = useState("");
  const [grantRole, setGrantRole] = useState<AdminRoleType>("pssi_regional_admin");
  const [grantPosition, setGrantPosition] = useState("");
  const [grantSkNumber, setGrantSkNumber] = useState("");
  const [grantSkDate, setGrantSkDate] = useState("2026-12-09");
  const [grantEndDate, setGrantEndDate] = useState("");
  const [grantDocumentUrl, setGrantDocumentUrl] = useState("");
  const [grantFile, setGrantFile] = useState<File | null>(null);
  const [grantNotes, setGrantNotes] = useState("");

  useEffect(() => {
    if (!isProvincialOrSuper) {
      setLoading(false);
      return;
    }
    void Promise.all([
      fetchEcosystemMetrics(),
      fetchRegionalBranchesSummary(),
      fetchRecentAuditLogs(10),
      fetchRecentDataAccessLogs(10),
      rpcClient.from("admin_mandates").select("id, user_id, organization_id, role, position, sk_number, sk_date, start_date, end_date, status, sk_document_url").eq("status", "active").order("created_at", { ascending: false }).limit(50),
    ]).then(([nextMetrics, nextBranches, nextAudit, nextAccess, mandates]) => {
      setMetrics(nextMetrics);
      setBranches(nextBranches);
      setAuditLogs(nextAudit);
      setAccessLogs(nextAccess);
      setActiveMandates(mandates.data ?? []);
    }).catch((error) => toast.error(error instanceof Error ? error.message : "Gagal memuat dashboard.")).finally(() => setLoading(false));
  }, [isProvincialOrSuper]);

  async function refreshMandates() {
    const result = await rpcClient.from("admin_mandates").select("id, user_id, organization_id, role, position, sk_number, sk_date, start_date, end_date, status, sk_document_url").eq("status", "active").order("created_at", { ascending: false }).limit(50);
    setActiveMandates(result.data ?? []);
  }

  async function handleGrant(event: FormEvent) {
    event.preventDefault();
    try {
      const skDocumentUrl = grantFile
        ? await uploadMandateDocument(grantFile)
        : grantDocumentUrl || null;
      await grantAdminMandate({
        userId: grantUserId,
        organizationId: grantOrganizationId,
        role: grantRole,
        position: grantPosition,
        skNumber: grantSkNumber,
        skDate: grantSkDate,
        endDate: grantEndDate || null,
        skDocumentUrl,
        notes: grantNotes || null,
      });
      toast.success("Mandat kepengurusan berhasil diterbitkan.");
      setGrantOpen(false);
      setGrantFile(null);
      await refreshMandates();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menerbitkan mandat.");
    }
  }

  async function handleRevoke() {
    try {
      await revokeAdminMandate(revokeId, revokeReason);
      toast.success("Mandat kepengurusan dicabut.");
      setRevokeOpen(false);
      setRevokeReason("");
      await refreshMandates();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mencabut mandat.");
    }
  }

  function saveSettings(event: FormEvent) {
    event.preventDefault();
    const result = validateSettingsInput(settings);
    if (!result.valid) {
      toast.error(result.error);
      return;
    }
    toast.success("Konfigurasi sesi berhasil divalidasi. Integrasi penyimpanan pusat dapat ditambahkan melalui migration baru.");
  }

  if (!canAccess) {
    return (
      <div>
        <PageHeader title="Akses Terbatas" subtitle="Super Admin Command Center" />
        <div className="mx-auto max-w-md p-5"><Alert variant="destructive"><LockKeyhole className="size-4" /><AlertTitle>Wewenang tidak cukup</AlertTitle><AlertDescription>Hanya Super Admin, Asprov PSSI, atau DPD APSSI yang dapat membuka pusat komando ini.</AlertDescription></Alert></div>
      </div>
    );
  }

  if (isRegionalAdmin && !isProvincialOrSuper) {
    return <RegionalBranchPortal data={regionalDashboard.data} isPending={regionalDashboard.isPending} error={regionalDashboard.error} />;
  }

  return (
    <div className="mx-auto max-w-7xl pb-10">
      <PageHeader title="Super Admin Command Center" subtitle="Komando ekosistem PSSI & APSSI Sulawesi Selatan" />
      <div className="px-4 py-5 sm:px-6">
        {loading ? (
          <div className="flex min-h-48 items-center justify-center"><LoaderCircle className="size-6 animate-spin text-primary" /></div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge className="gap-1.5 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="size-3.5" /> Sistem Operasional</Badge>
              <span className="text-xs text-muted-foreground">PSSI & APSSI Sulawesi Selatan</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {[
                { label: "Atlet Terdaftar", value: metrics?.totalAthletes ?? 0, icon: Users },
                { label: "Klub / SSB", value: metrics?.totalClubs ?? 0, icon: Building2 },
                { label: "Pelatih", value: metrics?.totalCoaches ?? 0, icon: Award },
                { label: "Turnamen Aktif", value: metrics?.totalActiveCompetitions ?? 0, icon: Trophy },
                { label: "Mandat Aktif", value: metrics?.totalActiveMandates ?? 0, icon: Gavel },
                { label: "Antrean", value: (metrics?.pendingIdentityVerifications ?? 0) + (metrics?.pendingCoachLicenses ?? 0), icon: Activity },
              ].map((metric) => {
                const MetricIcon = metric.icon;
                return (
                  <Card key={metric.label}><CardContent className="p-4"><MetricIcon className="size-4 text-primary" /><p className="mt-2 text-2xl font-black">{metric.value}</p><p className="mt-1 text-[11px] font-semibold text-muted-foreground">{metric.label}</p></CardContent></Card>
                );
              })}
            </div>

            <Tabs defaultValue="hub" className="mt-6">
              <div className="overflow-x-auto pb-2 no-scrollbar">
                <TabsList className="inline-flex h-auto w-max min-w-full justify-start gap-1 p-1 sm:w-full sm:justify-center"><TabsTrigger value="hub">Hub Operasional</TabsTrigger><TabsTrigger value="branches">24 Kab/Kota</TabsTrigger><TabsTrigger value="mandates">Mandat SK</TabsTrigger><TabsTrigger value="master">Master Data</TabsTrigger><TabsTrigger value="audit">Audit & PDP</TabsTrigger><TabsTrigger value="settings">Pengaturan</TabsTrigger></TabsList>
              </div>

              <TabsContent value="hub" className="mt-4 space-y-4">
                <div className="grid gap-3 md:grid-cols-3">
                  <LinkCard to="/admin/verifikasi" icon={FileCheck2} title="Verifikasi Identitas" badge={`${metrics?.pendingIdentityVerifications ?? 0} menunggu`} />
                  <LinkCard to="/admin/pelatih" icon={Award} title="Lisensi Pelatih APSSI" badge={`${metrics?.pendingCoachLicenses ?? 0} menunggu`} />
                  <LinkCard to="/admin/wasit" icon={ShieldCheck} title="Verifikasi Wasit PSSI" badge="Komite Wasit" />
                  <LinkCard to="/admin/kompetisi" icon={Trophy} title="Kompetisi & Kelas" badge={`${metrics?.totalActiveCompetitions ?? 0} aktif`} />
                </div>
                <Button onClick={() => setGrantOpen(true)} className="gap-2"><Gavel className="size-4" />Buka Dialog Penugasan Mandat</Button>
              </TabsContent>

              <TabsContent value="branches" className="mt-4"><Card><CardHeader><CardTitle>Struktur Cabang 24 Kabupaten/Kota</CardTitle></CardHeader><CardContent className="overflow-x-auto rounded-xl border border-border"><table className="w-full min-w-[650px] text-left text-xs sm:text-sm"><thead className="border-b text-muted-foreground"><tr><th className="p-3">Wilayah</th><th className="p-3">Askab/Askot PSSI</th><th className="p-3">Mandat</th><th className="p-3">DPC APSSI</th><th className="p-3">Mandat</th></tr></thead><tbody>{branches.map((branch) => <tr key={branch.regency_id} className="border-b last:border-0"><td className="p-3"><strong>{branch.regency_name}</strong><div className="text-muted-foreground">{branch.regency_code} · {branch.regency_type}</div></td><td className="p-3">{branch.pssi_org_name || "Belum ada"}</td><td className="p-3">{branch.pssi_active_mandates_count}</td><td className="p-3">{branch.apssi_org_name || "Belum ada"}</td><td className="p-3">{branch.apssi_active_mandates_count}</td></tr>)}</tbody></table></CardContent></Card></TabsContent>

              <TabsContent value="mandates" className="mt-4 space-y-4"><div className="flex justify-end"><Button onClick={() => setGrantOpen(true)} className="gap-2">+ Terbitkan Mandat SK Pengurus Baru</Button></div><Card><CardHeader><CardTitle>Mandat Aktif</CardTitle></CardHeader><CardContent className="space-y-2">{activeMandates.length === 0 ? <p className="text-xs text-muted-foreground">Belum ada mandat aktif.</p> : activeMandates.map((mandate) => <div key={mandate.id} className="flex items-center justify-between gap-3 rounded-xl border p-3"><div><p className="text-sm font-bold">{mandate.position}</p><p className="text-xs text-muted-foreground">SK {mandate.sk_number} · {mandate.role}</p></div><Button variant="outline" size="sm" onClick={() => { setRevokeId(mandate.id); setRevokeOpen(true); }}>Cabut Mandat</Button></div>)}</CardContent></Card></TabsContent>

              <TabsContent value="master" className="mt-4"><div className="grid gap-3 md:grid-cols-2"><MasterCard icon={Users} title="Direktori Atlet" value={metrics?.totalAthletes ?? 0} to="/verifikasi" /><MasterCard icon={Building2} title="Klub / SSB Terafiliasi" value={metrics?.totalClubs ?? 0} to="/organisasi" /><MasterCard icon={Award} title="Pelatih Berlisensi" value={metrics?.totalCoaches ?? 0} to="/admin/pelatih" /><MasterCard icon={ShieldCheck} title="Wasit PSSI Terverifikasi" value={0} to="/admin/wasit" /><MasterCard icon={Trophy} title="Arsip Kompetisi" value={metrics?.totalActiveCompetitions ?? 0} to="/admin/kompetisi" /></div></TabsContent>

              <TabsContent value="audit" className="mt-4"><div className="grid gap-4 lg:grid-cols-2"><AuditCard title="Audit Sistem" rows={auditLogs} /><AuditCard title="Akses Data Sensitif" rows={accessLogs} /></div></TabsContent>

              <TabsContent value="settings" className="mt-4"><Card><CardHeader><CardTitle>Konfigurasi Sistem</CardTitle></CardHeader><CardContent><form onSubmit={saveSettings} className="grid gap-4 sm:grid-cols-2"><SettingInput label="Musim Aktif" value={settings.activeSeason} onChange={(value) => setSettings({ ...settings, activeSeason: value })} /><SettingInput label="Dynamic QR TTL (detik)" type="number" value={String(settings.dynamicQrTtlSeconds)} onChange={(value) => setSettings({ ...settings, dynamicQrTtlSeconds: Number(value) })} /><SettingInput label="Batas Usia Safeguarding" type="number" value={String(settings.minorSafeguardingAgeLimit)} onChange={(value) => setSettings({ ...settings, minorSafeguardingAgeLimit: Number(value) })} /><SettingInput label="Hotline WhatsApp" value={settings.hotlineWhatsapp} onChange={(value) => setSettings({ ...settings, hotlineWhatsapp: value })} /><SettingInput label="Email Dukungan" value={settings.supportEmail} onChange={(value) => setSettings({ ...settings, supportEmail: value })} /><div className="flex items-center gap-3 rounded-xl border p-3"><Checkbox checked={settings.emergencyLockdown} onCheckedChange={(checked) => setSettings({ ...settings, emergencyLockdown: Boolean(checked) })} /><Label>Emergency Lockdown</Label></div><div className="sm:col-span-2"><Button type="submit" className="gap-2"><Settings className="size-4" />Simpan Konfigurasi</Button></div></form></CardContent></Card></TabsContent>
            </Tabs>
          </>
        )}
      </div>

      <Dialog open={grantOpen} onOpenChange={setGrantOpen}><DialogContent className="max-h-[92dvh] overflow-y-auto"><DialogHeader><DialogTitle>Terbitkan Mandat SK Pengurus</DialogTitle><DialogDescription>Pengangkatan resmi menggunakan hierarki PSSI/APSSI dan SK pelantikan.</DialogDescription></DialogHeader><form onSubmit={handleGrant} className="space-y-3"><SettingInput label="User ID Penerima" value={grantUserId} onChange={setGrantUserId} /><SettingInput label="Organization ID" value={grantOrganizationId} onChange={setGrantOrganizationId} /><div className="space-y-1.5"><Label>Peran</Label><Select value={grantRole} onValueChange={(value) => setGrantRole(value as AdminRoleType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(ADMIN_ROLE_LABELS).map(([role, label]) => <SelectItem key={role} value={role}>{label}</SelectItem>)}</SelectContent></Select></div><SettingInput label="Jabatan" value={grantPosition} onChange={setGrantPosition} /><SettingInput label="Nomor SK" value={grantSkNumber} onChange={setGrantSkNumber} /><SettingInput label="Tanggal SK" type="date" value={grantSkDate} onChange={setGrantSkDate} /><SettingInput label="Tanggal Selesai (kosong = 4 tahun)" type="date" value={grantEndDate} onChange={setGrantEndDate} /><div className="space-y-1.5"><Label htmlFor="grant-document">Unggah Berkas SK</Label><Input id="grant-document" type="file" accept="application/pdf,image/jpeg,image/png" onChange={(event) => setGrantFile(event.target.files?.[0] ?? null)} /><p className="text-xs text-muted-foreground">PDF, JPG, atau PNG maksimal 5 MB.</p></div><SettingInput label="URL Dokumen SK (alternatif)" value={grantDocumentUrl} onChange={setGrantDocumentUrl} /><div className="space-y-1.5"><Label>Catatan</Label><Textarea value={grantNotes} onChange={(event) => setGrantNotes(event.target.value)} /></div><DialogFooter><Button type="button" variant="outline" onClick={() => setGrantOpen(false)}>Batal</Button><Button type="submit">Terbitkan Mandat</Button></DialogFooter></form></DialogContent></Dialog>

      <Dialog open={revokeOpen} onOpenChange={setRevokeOpen}><DialogContent><DialogHeader><DialogTitle>Cabut Mandat Pengurus</DialogTitle><DialogDescription>Alasan pencabutan wajib dicatat untuk audit UU PDP.</DialogDescription></DialogHeader><div className="space-y-2"><Label htmlFor="revoke-reason">Alasan Pencabutan</Label><Textarea id="revoke-reason" value={revokeReason} onChange={(event) => setRevokeReason(event.target.value)} placeholder="Minimal 5 karakter" /></div><DialogFooter><Button variant="outline" onClick={() => setRevokeOpen(false)}>Batal</Button><Button variant="destructive" onClick={() => void handleRevoke()}>Cabut Mandat</Button></DialogFooter></DialogContent></Dialog>
    </div>
  );
}

function RegionalBranchPortal({ data, isPending, error }: { data: RegionalBranchDashboardData | undefined; isPending: boolean; error: Error | null }) {
  if (isPending) {
    return <div className="mx-auto max-w-5xl pb-10"><PageHeader title="Portal Cabang Kabupaten/Kota" subtitle="Memuat wilayah mandat Anda" /><div className="flex min-h-48 items-center justify-center"><LoaderCircle className="size-6 animate-spin text-primary" /></div></div>;
  }

  if (error) {
    return <div className="mx-auto max-w-5xl pb-10"><PageHeader title="Portal Cabang Kabupaten/Kota" subtitle="Dashboard pengurus wilayah" /><div className="px-4"><Alert variant="destructive"><AlertTitle>Dashboard cabang gagal dimuat</AlertTitle><AlertDescription>{error.message}</AlertDescription></Alert></div></div>;
  }

  if (!data?.has_branch || !data.branch || !data.regency || !data.metrics) {
    return <div className="mx-auto max-w-5xl pb-10"><PageHeader title="Portal Cabang Kabupaten/Kota" subtitle="Dashboard pengurus wilayah" /><div className="px-4"><Alert><AlertTitle>Mandat cabang aktif tidak ditemukan</AlertTitle><AlertDescription>Pastikan SK mandat Anda masih aktif dan terhubung ke organisasi kabupaten/kota.</AlertDescription></Alert></div></div>;
  }

  const { branch, regency, metrics } = data;
  const organizationBrand = branch.organization_kind === "pssi" ? "PSSI" : "APSSI";
  const dateLabel = (date: string | null) => date ? new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString("id-ID", { dateStyle: "long" }) : "Tidak ditentukan";
  const cards = [
    { label: "Klub / SSB Binaan", value: metrics.total_clubs, icon: Building2 },
    { label: "Pelatih Terdaftar", value: metrics.total_coaches, icon: Award },
    { label: "Wasit Cabang", value: metrics.total_referees, icon: ShieldCheck },
    { label: "Turnamen Lokal", value: metrics.total_competitions, icon: Trophy },
  ];

  return (
    <div className="mx-auto max-w-5xl pb-10">
      <PageHeader title="Portal Cabang Kabupaten/Kota" subtitle={`${branch.organization_name} · ${regency.name}`} />
      <div className="space-y-5 px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-center gap-3 border-b pb-4">
          <img src={branch.organization_kind === "pssi" ? "/images/logo_pssi.png" : "/images/logo_apssi.png"} alt={organizationBrand} className="size-11 object-contain" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase text-muted-foreground">{organizationBrand} · {regency.type}</p>
            <h2 className="text-lg font-bold">{branch.organization_name}</h2>
            <p className="text-sm text-muted-foreground">{regency.name} · {regency.code}</p>
          </div>
          <Badge variant="outline">{branch.organization_code}</Badge>
        </div>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Gavel className="size-4 text-primary" /> Mandat Pengurus</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div><p className="text-xs text-muted-foreground">Posisi / Jabatan</p><p className="mt-1 text-sm font-semibold">{branch.position}</p></div>
            <div><p className="text-xs text-muted-foreground">Nomor SK Penetapan</p><p className="mt-1 text-sm font-semibold">{branch.sk_number}</p></div>
            <div><p className="text-xs text-muted-foreground">Tanggal SK</p><p className="mt-1 text-sm font-semibold">{dateLabel(branch.sk_date)}</p></div>
            <div><p className="text-xs text-muted-foreground">Masa Bakti</p><p className="mt-1 text-sm font-semibold">{dateLabel(branch.start_date)} – {dateLabel(branch.end_date)}</p></div>
            {branch.sk_document_url ? <div className="sm:col-span-2 lg:col-span-4"><Button type="button" variant="link" className="h-auto p-0 text-sm font-semibold" onClick={async () => { const signedUrl = await getMandateDocumentSignedUrl(branch.sk_document_url!); if (signedUrl) window.open(signedUrl, "_blank", "noopener,noreferrer"); else toast.error("Berkas SK tidak dapat dibuka."); }}>Buka Berkas SK Resmi</Button></div> : null}
          </CardContent>
        </Card>

        <section aria-label="Metrik wilayah" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {cards.map(({ label, value, icon: Icon }) => <Card key={label}><CardContent className="p-4"><Icon className="size-4 text-primary" /><p className="mt-2 text-2xl font-black">{value}</p><p className="mt-1 text-xs font-medium text-muted-foreground">{label}</p></CardContent></Card>)}
        </section>

        <section aria-label="Akses cepat" className="space-y-2">
          <h2 className="text-sm font-bold">Akses Cepat</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            <Link to="/admin/verifikasi" className="rounded-md border bg-card p-4 transition hover:border-primary/50"><FileCheck2 className="size-5 text-primary" /><p className="mt-3 text-sm font-bold">Verifikasi Berkas Wilayah</p></Link>
            {branch.organization_kind === "pssi" ? (
              <>
                <Link to="/admin/wasit" className="rounded-md border bg-card p-4 transition hover:border-primary/50"><ShieldCheck className="size-5 text-primary" /><p className="mt-3 text-sm font-bold">Perangkat Wasit PSSI</p></Link>
                <Link to="/admin/kompetisi" className="rounded-md border bg-card p-4 transition hover:border-primary/50"><Trophy className="size-5 text-primary" /><p className="mt-3 text-sm font-bold">Penyelenggaraan Turnamen</p></Link>
              </>
            ) : (
              <>
                <Link to="/admin/pelatih" className="rounded-md border bg-card p-4 transition hover:border-primary/50"><Award className="size-5 text-primary" /><p className="mt-3 text-sm font-bold">Lisensi Pelatih APSSI</p></Link>
                <Link to="/organisasi" className="rounded-md border bg-card p-4 transition hover:border-primary/50"><Building2 className="size-5 text-primary" /><p className="mt-3 text-sm font-bold">Direktori SSB &amp; Pelatih Binaan</p></Link>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function LinkCard({ to, icon: Icon, title, badge }: { to: string; icon: typeof Activity; title: string; badge: string }) { return <Link to={to} className="rounded-xl border bg-card p-4 transition hover:border-primary/50"><div className="flex items-center justify-between"><Icon className="size-5 text-primary" /><Badge variant="secondary">{badge}</Badge></div><p className="mt-3 font-bold">{title}</p></Link>; }
function MasterCard({ icon: Icon, title, value, to }: { icon: typeof Activity; title: string; value: number; to: string }) { return <Link to={to} className="rounded-xl border bg-card p-5"><Icon className="size-5 text-primary" /><p className="mt-3 text-2xl font-black">{value}</p><p className="text-xs text-muted-foreground">{title}</p></Link>; }
function SettingInput({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) { return <div className="space-y-1.5"><Label>{label}</Label><Input type={type} value={value} onChange={(event) => onChange(event.target.value)} /></div>; }
function AuditCard({ title, rows }: { title: string; rows: any[] }) { return <Card><CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader><CardContent className="space-y-2">{rows.length === 0 ? <p className="text-xs text-muted-foreground">Belum ada aktivitas tercatat.</p> : rows.map((row) => <div key={row.id} className="rounded-lg border p-3 text-xs"><p className="font-semibold">{row.action || row.access_type}</p><p className="mt-1 text-muted-foreground">{row.table_name || row.access_reason || row.resource_path || "Data sensitif"}</p><p className="mt-1 text-[10px] text-muted-foreground">{row.created_at || row.accessed_at}</p></div>)}</CardContent></Card>; }
