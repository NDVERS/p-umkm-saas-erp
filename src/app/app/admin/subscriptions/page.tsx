import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isSuperadminEmail } from "@/lib/supabase/admin";
import {
  SuperadminPaymentsClient,
  type SuperadminPaymentItem,
} from "@/components/billing/superadmin-payments-client";

export default async function SuperadminSubscriptionsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await prisma.userProfile.findUnique({
    where: { id: user.id },
  });

  const allowed = Boolean(profile?.isSuperadmin) || isSuperadminEmail(user.email);
  if (!allowed) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        Akses ditolak. Halaman ini hanya dapat diakses oleh Superadmin (dikonfigurasi melalui{" "}
        <code>SUPERADMIN_EMAILS</code>).
      </div>
    );
  }

  const rawPayments = await prisma.subscriptionPayment.findMany({
    include: {
      tenant: true,
      targetPlan: true,
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
  });

  let adminClient: ReturnType<typeof createAdminClient> | null = null;
  try {
    adminClient = createAdminClient();
  } catch {
    adminClient = null;
  }

  const payments: SuperadminPaymentItem[] = await Promise.all(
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
        tenantName: p.tenant.name,
        tenantSlug: p.tenant.slug,
        targetPlanName: p.targetPlan.name,
        amount: p.amount,
        status: p.status,
        notes: p.notes,
        signedProofUrl,
        createdAt: p.createdAt.toISOString(),
      };
    })
  );

  return <SuperadminPaymentsClient payments={payments} />;
}
