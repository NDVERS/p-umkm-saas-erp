"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/tenant-context";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB

function detectImageSignature(
  buffer: Buffer
): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }

  return null;
}

export async function submitSubscriptionPaymentAction(
  _prevState: { error?: string; success?: string } | null,
  formData: FormData
) {
  const ctx = await requirePermission("settings.billing_and_team");
  const targetPlanId = String(formData.get("targetPlanId") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 300);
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

  if (targetPlan.id === ctx.tenant.planId) {
    return { error: "Anda sudah menggunakan paket ini." };
  }

  const existingPending = await prisma.subscriptionPayment.findFirst({
    where: {
      tenantId: ctx.tenant.id,
      status: "PENDING",
    },
    select: { id: true },
  });

  if (existingPending) {
    return {
      error: "Masih ada pengajuan pembayaran yang menunggu verifikasi Superadmin.",
    };
  }

  if (!file || file.size === 0) {
    return { error: "Unggah gambar bukti transfer QRIS terlebih dahulu." };
  }

  if (file.size > MAX_FILE_BYTES) {
    return { error: "Ukuran file maksimal 5MB." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageSignature(buffer);
  if (!detected) {
    return { error: "File tidak valid. Format bukti transfer wajib berupa gambar JPG, PNG, atau WebP." };
  }

  const admin = createAdminClient();

  // Pastikan bucket private payment-proofs tersedia
  const { error: bucketErr } = await admin.storage.createBucket("payment-proofs", {
    public: false,
  });
  if (bucketErr && !bucketErr.message.toLowerCase().includes("already exists")) {
    console.error("[billing] createBucket failed:", bucketErr.message);
    return { error: "Gagal menyiapkan penyimpanan bukti pembayaran. Silakan coba lagi." };
  }

  const objectPath = `${ctx.tenant.id}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${detected.ext}`;

  const { error: uploadErr } = await admin.storage
    .from("payment-proofs")
    .upload(objectPath, buffer, {
      contentType: detected.mime,
      upsert: false,
    });

  if (uploadErr) {
    console.error("[billing] upload failed:", uploadErr.message);
    return { error: "Gagal mengunggah bukti pembayaran. Silakan coba lagi." };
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
