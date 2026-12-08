import { Link, useLocation } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Home, ShieldCheck, Building2, IdCard, UserRound } from "lucide-react";
import type { ReactNode } from "react";

const tabs = [
  { to: "/", label: "Beranda", icon: Home },
  { to: "/verifikasi", label: "Verifikasi", icon: ShieldCheck },
  { to: "/organisasi", label: "Organisasi", icon: Building2 },
  { to: "/football-id", label: "ID Saya", icon: IdCard },
  { to: "/profil", label: "Akun", icon: UserRound },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useLocation().pathname;
  const isHomepage = pathname === "/";
  const isAuthPage = pathname === "/auth";
  const isAdminPortal = pathname.startsWith("/admin");

  if (isHomepage || isAuthPage) {
    return (
      <div className="flex min-h-dvh w-full flex-col bg-background">
        <main className="flex-1 w-full">{children}</main>
      </div>
    );
  }

  const containerClass = isAdminPortal ? "max-w-7xl" : "max-w-md";

  return (
    <div className={`mx-auto flex min-h-dvh w-full flex-col bg-background ${containerClass}`}>
      <main className="flex-1 pb-24">{children}</main>
      <nav
        aria-label="Navigasi utama"
        className={`fixed inset-x-0 bottom-0 z-40 mx-auto w-full border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur ${containerClass}`}
      >
        <ul className="grid grid-cols-5">
          {tabs.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link
                to={to}
                activeOptions={{ exact: to === "/" }}
                className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:text-accent"
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function PageHeader({ title, subtitle, backTo }: { title: string; subtitle?: string; backTo?: string }) {
  return (
    <header className="bg-hero px-5 pb-6 pt-[calc(env(safe-area-inset-top)+1.25rem)] text-primary-foreground">
      {backTo ? (
        <Link to={backTo} className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-foreground/80 hover:text-primary-foreground">
          <ArrowLeft className="size-3.5" aria-hidden /> Kembali
        </Link>
      ) : null}
      <h1 className="text-xl font-bold tracking-tight">{title}</h1>
      {subtitle ? <p className="mt-1 text-sm text-primary-foreground/75">{subtitle}</p> : null}
    </header>
  );
}
