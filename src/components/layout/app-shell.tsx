"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ClipboardCheck,
  CreditCard,
  FileBarChart2,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  ShoppingCart,
  Store,
  Users,
  X,
} from "lucide-react";
import type { MemberRole } from "@prisma/client";
import { cn } from "@/lib/utils";
import { getRoleLabel, hasPermission } from "@/lib/rbac/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BackToTop } from "@/components/ui/back-to-top";
import {
  signOutAction,
  switchOutletAction,
  switchTenantAction,
} from "@/app/app/actions";

interface AppShellProps {
  children: React.ReactNode;
  userEmail: string;
  role: MemberRole;
  isSuperadmin: boolean;
  activeTenant: {
    id: string;
    name: string;
    planName: string;
    subscriptionStatus: string;
  };
  tenants: Array<{ id: string; name: string }>;
  activeOutlet: { id: string; name: string } | null;
  outlets: Array<{ id: string; name: string }>;
}

export function AppShell({
  children,
  userEmail,
  role,
  isSuperadmin,
  activeTenant,
  tenants,
  activeOutlet,
  outlets,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  const navItems = [
    {
      label: "Dashboard",
      href: "/app/dashboard",
      icon: LayoutDashboard,
      visible: true,
    },
    {
      label: "Kasir / POS",
      href: "/app/pos",
      icon: ShoppingCart,
      visible: hasPermission(role, "pos.access"),
    },
    {
      label: "Stok & Produk",
      href: "/app/inventory",
      icon: Package,
      visible: hasPermission(role, "inventory.view"),
    },
    {
      label: "Absensi",
      href: "/app/attendance",
      icon: ClipboardCheck,
      visible: hasPermission(role, "attendance.clock_self"),
    },
    {
      label: "Laporan",
      href: "/app/reports",
      icon: FileBarChart2,
      visible: hasPermission(role, "report.view_sales"),
    },
    {
      label: "Tim & Cabang",
      href: "/app/team",
      icon: Users,
      visible: hasPermission(role, "settings.billing_and_team"),
    },
    {
      label: "Langganan",
      href: "/app/settings/billing",
      icon: CreditCard,
      visible: hasPermission(role, "settings.billing_and_team"),
    },
    {
      label: "Approval QRIS",
      href: "/app/admin/subscriptions",
      icon: ShieldCheck,
      visible: isSuperadmin,
    },
  ].filter((item) => item.visible);

  const sidebarContent = (
    <>
      <div className="flex h-14 items-center justify-between border-b border-border px-4">
        <Link
          href="/app/dashboard"
          translate="no"
          className="text-sm font-bold tracking-tight text-emerald-700"
          onClick={() => setMobileOpen(false)}
        >
          KasirKu ERP
        </Link>
        <div className="flex items-center gap-2">
          <Badge variant="success">{activeTenant.planName}</Badge>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 md:hidden"
            aria-label="Tutup menu navigasi"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="space-y-3 border-b border-border p-4">
        <div className="space-y-1">
          <label
            htmlFor="tenant-switcher"
            className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground"
          >
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            Toko / Tenant
          </label>
          <select
            id="tenant-switcher"
            value={activeTenant.id}
            onChange={(e) => switchTenantAction(e.target.value)}
            className="h-8 w-full rounded-md border border-border bg-white px-2 text-xs font-medium text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        {outlets.length > 0 && (
          <div className="space-y-1">
            <label
              htmlFor="outlet-switcher"
              className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground"
            >
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              Cabang Aktif
            </label>
            <select
              id="outlet-switcher"
              value={activeOutlet?.id ?? ""}
              onChange={(e) => switchOutletAction(e.target.value)}
              className="h-8 w-full rounded-md border border-border bg-white px-2 text-xs font-medium text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <nav aria-label="Menu utama" className="flex-1 space-y-1 p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const isPending = pendingHref === item.href && !active;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              aria-current={active ? "page" : undefined}
              onClick={() => {
                if (!active) setPendingHref(item.href);
                setMobileOpen(false);
              }}
              className={cn(
                "flex items-center justify-between gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-emerald-50 text-emerald-700"
                  : isPending
                  ? "bg-zinc-100 text-zinc-900"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </span>
              {isPending && (
                <Loader2
                  className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-700 motion-reduce:animate-none"
                  aria-hidden="true"
                />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-4">
        <div className="mb-3 space-y-1">
          <p className="truncate text-xs font-medium text-zinc-900">{userEmail}</p>
          <Badge variant="outline">{getRoleLabel(role)}</Badge>
        </div>
        <form action={signOutAction}>
          <Button type="submit" variant="outline" size="sm" className="w-full justify-start">
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Keluar
          </Button>
        </form>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 md:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-emerald-700 focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Lewati ke konten utama
      </a>

      {/* Mobile Top Bar */}
      <header className="no-print flex h-14 items-center justify-between border-b border-border bg-white px-4 md:hidden">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Buka menu navigasi"
          onClick={() => setMobileOpen(true)}
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </Button>
        <Link href="/app/dashboard" translate="no" className="text-sm font-bold text-emerald-700">
          KasirKu ERP
        </Link>
        <Badge variant="success">{activeTenant.planName}</Badge>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex overscroll-contain bg-black/40 md:hidden"
          onKeyDown={(e) => {
            if (e.key === "Escape") setMobileOpen(false);
          }}
        >
          <aside className="flex h-full w-64 flex-col border-r border-border bg-white">
            {sidebarContent}
          </aside>
          <button
            type="button"
            aria-label="Tutup menu"
            className="flex-1"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-border bg-white md:flex">
        {sidebarContent}
      </aside>

      <main id="main-content" className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        {children}
      </main>

      <BackToTop />
    </div>
  );
}
