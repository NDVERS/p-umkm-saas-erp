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
  resource: QuotaResource
): Promise<QuotaCheckResult> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: { plan: true },
  });

  if (!tenant) {
    throw new Error("Tenant tidak ditemukan.");
  }

  let current = 0;
  let max = 0;

  if (resource === "OUTLETS") {
    current = await prisma.outlet.count({ where: { tenantId, isActive: true } });
    max = tenant.plan.maxOutlets;
  } else if (resource === "PRODUCTS") {
    current = await prisma.product.count({ where: { tenantId, isActive: true } });
    max = tenant.plan.maxProducts;
  } else if (resource === "USERS") {
    current = await prisma.tenantMember.count({ where: { tenantId, isActive: true } });
    max = tenant.plan.maxUsers;
  }

  // max <= 0 berarti unlimited
  const allowed = max <= 0 || current < max;

  return {
    allowed,
    current,
    max,
    planName: tenant.plan.name,
  };
}
