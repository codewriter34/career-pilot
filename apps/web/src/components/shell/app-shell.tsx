"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  Compass,
  Files,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  SlidersHorizontal,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/auth-gate";
import { Mark } from "@/components/ui-bits";
import { usePreview } from "@/components/preview-provider";
import { cn } from "@/lib/utils";

const primaryNav: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/search-profiles", label: "Search profiles", icon: SlidersHorizontal },
  { href: "/cvs", label: "My CVs", icon: Files },
];

const workNav: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/applications", label: "Applications", icon: Inbox },
  { href: "/follow-ups", label: "Follow-ups", icon: Bell },
  { href: "/activity", label: "Activity", icon: History },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavList({
  items,
  pathname,
  onNavigate,
}: {
  items: typeof primaryNav;
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <ul className="grid gap-1">
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm",
                active
                  ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-[inset_3px_0_0_var(--sidebar-primary)]"
                  : "font-medium text-sidebar-foreground hover:bg-white/5",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { paused, setPaused } = usePreview();
  const { email, signOut } = useAuth();

  return (
    <div className="flex h-full flex-col">
      <Link href="/" onClick={onNavigate} className="flex items-center gap-2.5 px-2 text-white">
        <Mark className="size-8" />
        <span>
          <span className="block font-display text-xl leading-none">CareerPilot</span>
          <span className="mt-1 block truncate text-sm text-sidebar-foreground">
            {email ?? "Personal workspace"}
          </span>
        </span>
      </Link>
      <nav aria-label="Primary" className="mt-8">
        <NavList items={primaryNav} pathname={pathname} onNavigate={onNavigate} />
        <p className="mt-6 mb-2 px-2.5 text-xs font-semibold tracking-[0.12em] text-sidebar-foreground/70 uppercase">
          Pipeline
        </p>
        <NavList items={workNav} pathname={pathname} onNavigate={onNavigate} />
      </nav>
      <div className="mt-auto grid gap-2 pt-6">
        <Link
          href="/settings"
          onClick={onNavigate}
          aria-current={isActive(pathname, "/settings") ? "page" : undefined}
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm",
            isActive(pathname, "/settings")
              ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-[inset_3px_0_0_var(--sidebar-primary)]"
              : "font-medium text-sidebar-foreground hover:bg-white/5",
          )}
        >
          <Settings className="size-4" aria-hidden="true" />
          Settings
        </Link>
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left text-sm font-medium text-sidebar-foreground hover:bg-white/5"
        >
          <LogOut className="size-4" aria-hidden="true" />
          Sign out
        </button>
        <button
          type="button"
          aria-pressed={paused}
          onClick={() => setPaused(!paused)}
          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-2.5 text-left text-sm text-sidebar-foreground"
        >
          <span className="block font-semibold">
            {paused ? "Agent paused" : "Agent running"}
          </span>
          <span className="mt-0.5 block text-xs text-sidebar-foreground/80">
            {paused ? "Discovery and drafts are held." : "Pause background work."}
          </span>
        </button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { paused } = usePreview();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-sidebar-border bg-sidebar p-4 md:block">
        <SideNav />
      </aside>
      {open ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Dismiss menu"
            className="absolute inset-0 bg-sidebar/60"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 bg-sidebar p-4 shadow-none">
            <div className="mb-4 flex justify-end">
              <button
                type="button"
                aria-label="Close menu"
                className="rounded-lg p-2 text-white hover:bg-white/10"
                onClick={() => setOpen(false)}
              >
                <X className="size-4" />
              </button>
            </div>
            <SideNav
              onNavigate={() => {
                requestAnimationFrame(() => setOpen(false));
              }}
            />
          </div>
        </div>
      ) : null}
      <div className="md:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur md:px-8">
          <button
            type="button"
            className="rounded-lg p-2 text-foreground hover:bg-muted md:hidden"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Menu className="size-4" />
          </button>
          <p className="min-w-0 flex-1 text-sm font-medium text-body">
            Approve a draft before a handoff can be recorded as submitted.
          </p>
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium",
              paused
                ? "bg-secondary text-secondary-foreground"
                : "bg-primary text-primary-foreground",
            )}
          >
            {paused ? "Paused" : "Running"}
          </span>
        </header>
        <main id="main" className="px-4 py-8 md:px-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
