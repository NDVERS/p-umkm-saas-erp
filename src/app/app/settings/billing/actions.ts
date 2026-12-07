"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/tenant-context";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function submitSubscriptionPaymentAction(
  _prevState: { error?: string; success?: string } | null,
  formData: FormData
) {
  const ctx = await requirePermission("settings.billing_and_team");
  const targetPlanId = String(formData.get("targetPlanId") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const file = formData.get("proofFile") as File | null;

  if (!targetPlanId) {
    return { error: "Pilih paket tujuan terlebih dahulu." };
  }

  const targetPlan = await prisma.plan.findUnique({
    where: { id: targetPlanId },
  });

  if (!targetPlan || targetPlan.priceMonthly <= 0) {
    return { error: "Paket tujuan tidak valid untuk pembayaran upgrade." };
  }

  if (!file || file.size === 0) {
    return { error: "Unggah gambar bukti transfer QRIS terlebih dahulu." };
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    return { error: "Format file harus JPG, PNG, atau WebP." };
  }

  if (file.size > MAX_FILE_BYTES) {
    return { error: "Ukuran file maksimal 5MB." };
  }

  const admin = createAdminClient();

  // Pastikan bucket private payment-proofs tersedia
  const { error: bucketErr } = await admin.storage.createBucket("payment-proofs", {
    public: false,
  });
  if (bucketErr && !bucketErr.message.toLowerCase().includes("already exists")) {
    return { error: `Gagal menyiapkan bucket storage: ${bucketErr.message}` };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const objectPath = `${ctx.tenant.id}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${ext}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadErr } = await admin.storage
    .from("payment-proofs")
    .upload(objectPath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return { error: `Gagal mengunggah bukti bayar: ${uploadErr.message}` };
  }

  await prisma.subscriptionPayment.create({
    data: {
      tenantId: ctx.tenant.id,
      targetPlanId: targetPlan.id,
      amount: targetPlan.priceMonthly,
      paymentMethod: "QRIS_MANUAL",
      proofImageUrl: objectPath,
      notes: notes || null,
      status: "PENDING",
    },
  });

  revalidatePath("/app/settings/billing");
  revalidatePath("/app/admin/subscriptions");
  return {
    success: `Pengajuan upgrade ke paket ${targetPlan.name} berhasil dikirim dan menunggu verifikasi Superadmin.`,
  };
}
