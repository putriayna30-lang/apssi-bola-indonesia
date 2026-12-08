import { Link, useLocation } from "@tanstack/react-router";
import { ArrowLeft, Building2, IdCard, LogIn, UserRound } from "lucide-react";
import type { ReactNode } from "react";

const tabs = [
  { to: "/football-id", label: "ID Saya", icon: IdCard },
  { to: "/klub", label: "Klub Saya", icon: Building2 },
  { to: "/profil", label: "Akun Saya", icon: UserRound },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useLocation().pathname;
  const isAdminPortal = pathname.startsWith("/admin");
  const isPublicRoute = ["/", "/auth", "/verifikasi", "/organisasi", "/kompetisi"].includes(pathname);

  if (isPublicRoute) {
    return (
      <div className="flex min-h-dvh w-full flex-col bg-background">
        <main className="flex-1 w-full">{children}</main>
      </div>
    );
  }

  const containerClass = isAdminPortal ? "max-w-7xl" : "max-w-md";

  return (
    <div className={`mx-auto flex min-h-dvh w-full flex-col bg-background ${containerClass}`}>
      <main className={isAdminPortal ? "flex-1" : "flex-1 pb-24"}>{children}</main>
      {!isAdminPortal ? (
        <nav
          aria-label="Navigasi utama"
          className={`fixed inset-x-0 bottom-0 z-40 mx-auto w-full border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur ${containerClass}`}
        >
          <ul className="grid grid-cols-3">
            {tabs.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:text-accent"
                >
                  <Icon className="size-5" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}

export function PageHeader({ title, subtitle, backTo = "/" }: { title: string; subtitle?: string; backTo?: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
      <div className="mx-auto flex max-w-6xl items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to={backTo} className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted" title="Kembali">
            <ArrowLeft className="size-4" />
          </Link>
          <div><h1 className="text-base font-bold text-foreground sm:text-lg">{title}</h1>{subtitle ? <p className="text-xs text-muted-foreground">{subtitle}</p> : null}</div>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/" className="hidden text-xs font-semibold text-muted-foreground hover:text-foreground sm:inline-block">Beranda</Link>
          <Link to="/auth" className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground shadow-sm hover:bg-primary/90"><LogIn className="size-3.5" /><span>Masuk / Akun</span></Link>
        </div>
      </div>
    </header>
  );
}
