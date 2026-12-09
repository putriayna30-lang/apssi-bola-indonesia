import { Link, useLocation } from "@tanstack/react-router";
import {
  ArrowLeft,
  Award,
  Building2,
  GraduationCap,
  IdCard,
  LogOut,
  Shield,
  Trophy,
  UserRound,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const mobileTabs = [
  { to: "/football-id", label: "ID Saya", icon: IdCard },
  { to: "/klub", label: "Klub", icon: Building2 },
  { to: "/kompetisi", label: "Turnamen", icon: Trophy },
  { to: "/profil", label: "Akun", icon: UserRound },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useLocation().pathname;
  const isPublicLanding = pathname === "/";
  const isAuthPage = pathname === "/auth";

  const { data: userRoles = [] } = useQuery({
    queryKey: ["app-shell-user-roles"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
      return (data ?? []).map((row) => row.role);
    },
    staleTime: 60_000,
  });

  const [witaTime, setWitaTime] = useState("");

  useEffect(() => {
    const updateTime = () => {
      setWitaTime(new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Makassar",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date()) + " WITA");
    };
    updateTime();
    const timer = window.setInterval(updateTime, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const adminRoles = ["platform_super_admin", "platform_security_admin", "auditor_readonly", "pssi_provincial_admin", "pssi_regional_admin", "apssi_provincial_admin", "apssi_regional_admin"];
  const pssiRoles = ["platform_super_admin", "pssi_provincial_admin", "pssi_regional_admin"];
  const apssiRoles = ["platform_super_admin", "apssi_provincial_admin", "apssi_regional_admin"];
  const tournamentRoles = ["platform_super_admin", "platform_security_admin", "pssi_provincial_admin", "pssi_regional_admin", "apssi_provincial_admin", "apssi_regional_admin", "eo_manager"];

  const hasAdminAccess = userRoles.some((role: string) => adminRoles.includes(role));
  const hasPssiRole = userRoles.some((role: string) => pssiRoles.includes(role));
  const hasApssiRole = userRoles.some((role: string) => apssiRoles.includes(role));
  const hasTournamentAccess = userRoles.some((role: string) => tournamentRoles.includes(role));
  const hasClubManagerRole = userRoles.includes("club_manager");
  const hasExpandedMobileDock = hasAdminAccess || hasTournamentAccess || hasClubManagerRole;
  const mobileManageTarget = (hasAdminAccess ? "/admin" : hasTournamentAccess ? "/admin/kompetisi" : "/klub") as "/admin" | "/admin/kompetisi" | "/klub";

  if (isPublicLanding || isAuthPage) {
    return (
      <div className="flex min-h-dvh w-full flex-col bg-background">
        <main className="w-full flex-1">{children}</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh w-full flex-col bg-background">
      <header className="sticky top-0 z-40 hidden border-b border-border/80 bg-card/95 backdrop-blur md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <Link to="/" className="flex items-center gap-3 transition-opacity hover:opacity-90">
            <div className="flex items-center gap-2">
              <img src="/images/logo_pssi.png" alt="PSSI" className="h-8 w-auto object-contain" />
              <div className="h-5 w-px bg-border" />
              <img src="/images/logo_apssi.png" alt="APSSI" className="h-8 w-auto object-contain" />
            </div>
            <div>
              <span className="text-sm font-extrabold tracking-tight text-foreground">APSSI-BolaID</span>
              <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">SULSEL</span>
            </div>
          </Link>

          <nav className="flex items-center gap-1 text-sm font-medium">
            <Link to="/football-id" className="flex items-center gap-2 rounded-lg px-3 py-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-primary/10 data-[status=active]:text-primary">
              <IdCard className="size-4" /> <span>Football ID</span>
            </Link>
            <Link to="/klub" className="flex items-center gap-2 rounded-lg px-3 py-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-primary/10 data-[status=active]:text-primary">
              <Building2 className="size-4" /> <span>Portal Klub</span>
            </Link>
            <Link to="/kompetisi" className="flex items-center gap-2 rounded-lg px-3 py-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-primary/10 data-[status=active]:text-primary">
              <Trophy className="size-4" /> <span>Kompetisi</span>
            </Link>
            <Link to="/organisasi" className="flex items-center gap-2 rounded-lg px-3 py-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-primary/10 data-[status=active]:text-primary">
              <GraduationCap className="size-4" /> <span>Pelatih &amp; SSB</span>
            </Link>
            {hasPssiRole ? (
              <Link to="/admin/wasit" className="flex items-center gap-2 rounded-lg px-3 py-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-primary/10 data-[status=active]:text-primary">
                <Shield className="size-4" /> <span>Komite Wasit PSSI</span>
              </Link>
            ) : null}
            {hasApssiRole ? (
              <Link to="/admin/pelatih" className="flex items-center gap-2 rounded-lg px-3 py-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-primary/10 data-[status=active]:text-primary">
                <Award className="size-4" /> <span>Lisensi Pelatih APSSI</span>
              </Link>
            ) : null}
            {hasTournamentAccess ? (
              <Link to="/admin/kompetisi" className="flex items-center gap-2 rounded-lg px-3 py-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-primary/10 data-[status=active]:text-primary">
                <Trophy className="size-4" /> <span>Panitia Turnamen</span>
              </Link>
            ) : null}
            {hasAdminAccess ? (
              <Link to="/admin" className="flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 font-bold text-primary transition-colors hover:bg-primary/20 data-[status=active]:bg-primary data-[status=active]:text-primary-foreground">
                <Shield className="size-4" /> <span>Command Center</span>
              </Link>
            ) : null}
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2.5 py-1.5 text-[10px] font-semibold text-muted-foreground xl:flex">
              <span>Musim 2026/2027</span><span aria-hidden>·</span><span>UU PDP 27/2022 Aktif</span><span aria-hidden>·</span><span>{witaTime}</span>
            </div>
            <Link to="/profil" className="flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm transition hover:bg-muted">
              <UserRound className="size-3.5 text-primary" /> <span>Akun Saya</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <div className="w-full pb-20 md:pb-6">{children}</div>
      </main>

      <nav aria-label="Navigasi utama seluler" className="fixed inset-x-3 bottom-3 z-40 mx-auto w-[calc(100%-1.5rem)] rounded-2xl border border-border/80 os-glass pb-[env(safe-area-inset-bottom)] shadow-lg md:hidden">
          <ul className={hasExpandedMobileDock ? "grid grid-cols-5" : "grid grid-cols-4"}>
            {mobileTabs.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link to={to} className="group relative flex min-h-14 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:font-bold data-[status=active]:text-primary">
                  <Icon className="size-5" aria-hidden /> {label}
                  <span className="absolute bottom-1 size-1 rounded-full bg-primary opacity-0 group-data-[status=active]:opacity-100" />
                </Link>
              </li>
            ))}
            {hasExpandedMobileDock ? (
              <li>
                <Link to={mobileManageTarget} className="group relative flex min-h-14 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:font-bold data-[status=active]:text-primary">
                  <Shield className="size-5" aria-hidden /> Kelola
                  <span className="absolute bottom-1 size-1 rounded-full bg-primary opacity-0 group-data-[status=active]:opacity-100" />
                </Link>
              </li>
            ) : null}
          </ul>
        </nav>
    </div>
  );
}

export function PageHeader({ title, subtitle, backTo = "/" }: { title: string; subtitle?: string; backTo?: string }) {
  return (
    <header className="sticky top-0 z-30 mb-6 -mx-4 -mt-4 border-b border-border/80 bg-background/95 px-4 py-3.5 backdrop-blur sm:-mx-6 sm:-mt-6 sm:px-6 lg:-mx-8 lg:-mt-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to={backTo} className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition hover:bg-muted" title="Kembali">
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <h1 className="text-base font-bold text-foreground sm:text-xl">{title}</h1>
            {subtitle ? <p className="text-xs text-muted-foreground sm:text-sm">{subtitle}</p> : null}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/" className="hidden text-xs font-semibold text-muted-foreground hover:text-foreground sm:inline-block">Beranda</Link>
          <Link to="/profil" className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted">
            <UserRound className="size-3.5 text-primary" /> <span className="hidden sm:inline">Profil</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
