import fs from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/tenant-context";
import { checkQuota } from "@/lib/quota/check-quota";
import { createAdminClient, isSuperadminEmail } from "@/lib/supabase/admin";
import { BillingClient } from "@/components/billing/billing-client";

function findQrisOptions(): Array<{ label: string; src: string }> {
  const candidates = [
    { file: "qris-dana.png", label: "QRIS DANA" },
    { file: "qris-gopay.png", label: "QRIS GoPay" },
    { file: "qris.png", label: "QRIS Pembayaran" },
    { file: "qris.jpg", label: "QRIS Pembayaran" },
  ];

  const found: Array<{ label: string; src: string }> = [];
  for (const c of candidates) {
    const abs = path.join(process.cwd(), "public", "qris", c.file);
    if (fs.existsSync(abs)) {
      found.push({ label: c.label, src: `/qris/${c.file}` });
    }
  }
  return found;
}

export default async function BillingPage() {
  const ctx = await requirePermission("settings.billing_and_team");

  const [plans, rawPayments, outletQuota, productQuota, userQuota, profile] =
    await Promise.all([
      prisma.plan.findMany({ orderBy: { priceMonthly: "asc" } }),
      prisma.subscriptionPayment.findMany({
        where: { tenantId: ctx.tenant.id },
        include: { targetPlan: true },
        orderBy: { createdAt: "desc" },
      }),
      checkQuota(ctx.tenant.id, "OUTLETS", ctx.tenant.plan),
      checkQuota(ctx.tenant.id, "PRODUCTS", ctx.tenant.plan),
      checkQuota(ctx.tenant.id, "USERS", ctx.tenant.plan),
      prisma.userProfile.findUnique({ where: { id: ctx.user.id } }),
    ]);

  let adminClient: ReturnType<typeof createAdminClient> | null = null;
  try {
    adminClient = createAdminClient();
  } catch {
    adminClient = null;
  }

  const payments = await Promise.all(
    rawPayments.map(async (p) => {
      let signedProofUrl: string | null = null;
      if (adminClient && p.proofImageUrl) {
        const { data } = await adminClient.storage
          .from("payment-proofs")
          .createSignedUrl(p.proofImageUrl, 3600);
        signedProofUrl = data?.signedUrl ?? null;
      }
      return {
        id: p.id,
        planName: p.targetPlan.name,
        amount: p.amount,
        status: p.status,
        notes: p.notes,
        signedProofUrl,
        createdAt: p.createdAt.toISOString(),
      };
    })
  );

  const isSuperadmin =
    Boolean(profile?.isSuperadmin) || isSuperadminEmail(ctx.user.email);

  return (
    <BillingClient
      currentPlanId={ctx.tenant.planId}
      currentPlanName={ctx.tenant.plan.name}
      subscriptionStatus={ctx.tenant.subscriptionStatus}
      subscriptionEndsAt={
        ctx.tenant.subscriptionEndsAt ? ctx.tenant.subscriptionEndsAt.toISOString() : null
      }
      trialEndsAt={ctx.tenant.trialEndsAt ? ctx.tenant.trialEndsAt.toISOString() : null}
      isSuperadmin={isSuperadmin}
      qrisOptions={findQrisOptions()}
      plans={plans.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        priceMonthly: p.priceMonthly,
        maxOutlets: p.maxOutlets,
        maxProducts: p.maxProducts,
        maxUsers: p.maxUsers,
      }))}
      payments={payments}
      quotas={{
        outlets: { current: outletQuota.current, max: outletQuota.max },
        products: { current: productQuota.current, max: productQuota.max },
        users: { current: userQuota.current, max: userQuota.max },
      }}
    />
  );
}
