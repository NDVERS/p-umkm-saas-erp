"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { createClient } from "@/lib/supabase/server";
import { isSuperadminEmail } from "@/lib/supabase/admin";

async function assertSuperadmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Tidak terautentikasi.");
  }

  const profile = await prisma.userProfile.findUnique({
    where: { id: user.id },
  });

  const allowed = Boolean(profile?.isSuperadmin) || isSuperadminEmail(user.email);
  if (!allowed) {
    throw new Error("Akses ditolak: Khusus Superadmin.");
  }

  return user;
}

export async function reviewSubscriptionPaymentAction(input: {
  paymentId: string;
  decision: "APPROVED" | "REJECTED";
}) {
  const adminUser = await assertSuperadmin();

  try {
    await prisma.$transaction(async (tx) => {
      const payment = await tx.subscriptionPayment.findUnique({
        where: { id: input.paymentId },
      });

      if (!payment) {
        throw new Error("Data pengajuan tidak ditemukan.");
      }

      if (payment.status !== "PENDING") {
        throw new Error("Pengajuan ini sudah direview sebelumnya.");
      }

      await tx.subscriptionPayment.update({
        where: { id: payment.id },
        data: {
          status: input.decision,
          reviewedById: adminUser.id,
          reviewedAt: new Date(),
        },
      });

      if (input.decision === "APPROVED") {
        const endsAt = new Date();
        endsAt.setDate(endsAt.getDate() + 30);

        await tx.tenant.update({
          where: { id: payment.tenantId },
          data: {
            planId: payment.targetPlanId,
            subscriptionStatus: "ACTIVE",
            subscriptionEndsAt: endsAt,
          },
        });
      }
    });

    revalidatePath("/app/admin/subscriptions");
    revalidatePath("/app/settings/billing");
    revalidatePath("/app/dashboard");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Gagal memproses review.",
    };
  }
}
