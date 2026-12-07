import type { Plan } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export type QuotaResource = "OUTLETS" | "PRODUCTS" | "USERS";

export interface QuotaCheckResult {
  allowed: boolean;
  current: number;
  max: number;
  planName: string;
}

export async function checkQuota(
  tenantId: string,
  resource: QuotaResource,
  knownPlan?: Pick<Plan, "name" | "maxOutlets" | "maxProducts" | "maxUsers">
): Promise<QuotaCheckResult> {
  const plan =
    knownPlan ??
    (
      await prisma.tenant.findUnique({
        where: { id: tenantId },
        include: { plan: true },
      })
    )?.plan;

  if (!plan) {
    throw new Error("Tenant tidak ditemukan.");
  }

  let current = 0;
  let max = 0;

  if (resource === "OUTLETS") {
    current = await prisma.outlet.count({ where: { tenantId, isActive: true } });
    max = plan.maxOutlets;
  } else if (resource === "PRODUCTS") {
    current = await prisma.product.count({ where: { tenantId, isActive: true } });
    max = plan.maxProducts;
  } else if (resource === "USERS") {
    current = await prisma.tenantMember.count({ where: { tenantId, isActive: true } });
    max = plan.maxUsers;
  }

  // max <= 0 berarti unlimited
  const allowed = max <= 0 || current < max;

  return {
    allowed,
    current,
    max,
    planName: plan.name,
  };
}
