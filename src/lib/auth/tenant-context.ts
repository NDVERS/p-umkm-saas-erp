import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { createClient } from "@/lib/supabase/server";
import { isSuperadminEmail } from "@/lib/supabase/admin";
import { hasPermission, type Permission } from "@/lib/rbac/permissions";

export const ACTIVE_TENANT_COOKIE = "umkm_active_tenant_id";
export const ACTIVE_OUTLET_COOKIE = "umkm_active_outlet_id";

export const getTenantContext = cache(async () => {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const memberships = await prisma.tenantMember.findMany({
    where: {
      userId: user.id,
      isActive: true,
    },
    include: {
      user: {
        select: { isSuperadmin: true },
      },
      tenant: {
        include: {
          plan: true,
          outlets: {
            where: { isActive: true },
            orderBy: { createdAt: "asc" },
          },
        },
      },
      outletAccesses: true,
    },
    orderBy: { createdAt: "asc" },
  });

  if (memberships.length === 0) {
    redirect("/onboarding");
  }

  const cookieStore = await cookies();
  const savedTenantId = cookieStore.get(ACTIVE_TENANT_COOKIE)?.value;
  const savedOutletId = cookieStore.get(ACTIVE_OUTLET_COOKIE)?.value;

  const activeMembership =
    memberships.find((m) => m.tenantId === savedTenantId) ?? memberships[0];

  const allOutlets = activeMembership.tenant.outlets;
  const allowedOutletIds =
    activeMembership.role === "OWNER" || activeMembership.outletAccesses.length === 0
      ? allOutlets.map((o) => o.id)
      : activeMembership.outletAccesses.map((a) => a.outletId);

  const accessibleOutlets = allOutlets.filter((o) =>
    allowedOutletIds.includes(o.id)
  );

  const activeOutlet =
    accessibleOutlets.find((o) => o.id === savedOutletId) ??
    accessibleOutlets[0] ??
    null;

  const isSuperadmin =
    Boolean(activeMembership.user.isSuperadmin) || isSuperadminEmail(user.email);

  return {
    user,
    isSuperadmin,
    memberships,
    activeMembership,
    tenant: activeMembership.tenant,
    role: activeMembership.role,
    accessibleOutlets,
    activeOutlet,
  };
});

export async function requirePermission(permission: Permission) {
  const ctx = await getTenantContext();
  if (!hasPermission(ctx.role, permission)) {
    throw new Error("Akses ditolak: Anda tidak memiliki izin untuk aksi ini.");
  }
  return ctx;
}
