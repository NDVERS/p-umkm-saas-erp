import { Suspense } from "react";
import { getTenantContext } from "@/lib/auth/tenant-context";
import { AppShell } from "@/components/layout/app-shell";

export const instant = false;

async function WorkspaceLoader({ children }: { children: React.ReactNode }) {
  const ctx = await getTenantContext();

  return (
    <AppShell
      userEmail={ctx.user.email ?? ""}
      role={ctx.role}
      isSuperadmin={ctx.isSuperadmin}
      activeTenant={{
        id: ctx.tenant.id,
        name: ctx.tenant.name,
        planName: ctx.tenant.plan.name,
        subscriptionStatus: ctx.tenant.subscriptionStatus,
      }}
      tenants={ctx.memberships.map((m) => ({
        id: m.tenant.id,
        name: m.tenant.name,
      }))}
      activeOutlet={
        ctx.activeOutlet
          ? { id: ctx.activeOutlet.id, name: ctx.activeOutlet.name }
          : null
      }
      outlets={ctx.accessibleOutlets.map((o) => ({
        id: o.id,
        name: o.name,
      }))}
    >
      {children}
    </AppShell>
  );
}

export default function AppWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-muted-foreground">
          Memuat workspace…
        </div>
      }
    >
      <WorkspaceLoader>{children}</WorkspaceLoader>
    </Suspense>
  );
}
