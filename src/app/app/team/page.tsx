import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/tenant-context";
import { checkQuota } from "@/lib/quota/check-quota";
import { TeamClient } from "@/components/team/team-client";

export default async function TeamPage() {
  const ctx = await requirePermission("settings.billing_and_team");

  const [outlets, members, outletQuota, userQuota] = await Promise.all([
    prisma.outlet.findMany({
      where: { tenantId: ctx.tenant.id },
      orderBy: { createdAt: "asc" },
    }),
    prisma.tenantMember.findMany({
      where: { tenantId: ctx.tenant.id },
      include: {
        user: true,
        outletAccesses: {
          include: { outlet: true },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    checkQuota(ctx.tenant.id, "OUTLETS", ctx.tenant.plan),
    checkQuota(ctx.tenant.id, "USERS", ctx.tenant.plan),
  ]);

  return (
    <TeamClient
      currentMemberId={ctx.activeMembership.id}
      outletQuota={{
        current: outletQuota.current,
        max: outletQuota.max,
        planName: outletQuota.planName,
      }}
      userQuota={{
        current: userQuota.current,
        max: userQuota.max,
        planName: userQuota.planName,
      }}
      outlets={outlets.map((o) => ({
        id: o.id,
        name: o.name,
        address: o.address,
        phone: o.phone,
        isActive: o.isActive,
      }))}
      members={members.map((m) => ({
        id: m.id,
        fullName: m.user.fullName,
        email: m.user.email,
        role: m.role,
        isActive: m.isActive,
        outletNames: m.outletAccesses.map((a) => a.outlet.name),
      }))}
    />
  );
}
