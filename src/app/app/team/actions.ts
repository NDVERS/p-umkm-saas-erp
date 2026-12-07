"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/tenant-context";
import { checkQuota } from "@/lib/quota/check-quota";
import { createAdminClient } from "@/lib/supabase/admin";

const outletSchema = z.object({
  name: z.string().trim().min(2, "Nama cabang minimal 2 karakter").max(80),
  address: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(30).optional(),
});

const addMemberSchema = z.object({
  fullName: z.string().trim().min(2, "Nama minimal 2 karakter").max(80),
  email: z.string().trim().email("Format email tidak valid"),
  password: z.string().min(6, "Password minimal 6 karakter").optional().or(z.literal("")),
  role: z.enum(["MANAGER", "CASHIER", "WAREHOUSE", "OWNER"]),
  outletIds: z.array(z.string()).default([]),
});

export async function createOutletAction(input: z.infer<typeof outletSchema>) {
  const ctx = await requirePermission("settings.billing_and_team");
  const quota = await checkQuota(ctx.tenant.id, "OUTLETS");
  if (!quota.allowed) {
    return {
      error: `Kuota cabang paket ${quota.planName} sudah penuh (${quota.current}/${quota.max}). Upgrade paket untuk menambah cabang.`,
    };
  }

  const parsed = outletSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data cabang tidak valid." };
  }

  await prisma.outlet.create({
    data: {
      tenantId: ctx.tenant.id,
      name: parsed.data.name,
      address: parsed.data.address || null,
      phone: parsed.data.phone || null,
    },
  });

  revalidatePath("/app/team");
  revalidatePath("/app/dashboard");
  return { success: true };
}

export async function addTeamMemberAction(input: z.infer<typeof addMemberSchema>) {
  const ctx = await requirePermission("settings.billing_and_team");
  const quota = await checkQuota(ctx.tenant.id, "USERS");
  if (!quota.allowed) {
    return {
      error: `Kuota karyawan paket ${quota.planName} sudah penuh (${quota.current}/${quota.max}). Upgrade paket untuk menambah karyawan.`,
    };
  }

  const parsed = addMemberSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data karyawan tidak valid." };
  }

  const emailLower = parsed.data.email.toLowerCase();

  let profile = await prisma.userProfile.findUnique({
    where: { email: emailLower },
  });

  if (!profile) {
    if (!parsed.data.password) {
      return {
        error: "Akun email belum terdaftar. Masukkan password awal (min. 6 karakter) untuk membuat akun karyawan.",
      };
    }

    const admin = createAdminClient();
    const { data: createdUser, error: authErr } = await admin.auth.admin.createUser({
      email: emailLower,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: { full_name: parsed.data.fullName },
    });

    if (authErr || !createdUser.user) {
      return { error: authErr?.message ?? "Gagal membuat akun Auth karyawan." };
    }

    profile = await prisma.userProfile.create({
      data: {
        id: createdUser.user.id,
        email: emailLower,
        fullName: parsed.data.fullName,
      },
    });
  }

  const existingMember = await prisma.tenantMember.findUnique({
    where: {
      tenantId_userId: {
        tenantId: ctx.tenant.id,
        userId: profile.id,
      },
    },
  });

  if (existingMember) {
    return { error: "User tersebut sudah terdaftar sebagai anggota di toko ini." };
  }

  // Validasi outletIds milik tenant ini
  const validOutlets = await prisma.outlet.findMany({
    where: {
      tenantId: ctx.tenant.id,
      id: { in: parsed.data.outletIds },
    },
    select: { id: true },
  });

  await prisma.tenantMember.create({
    data: {
      tenantId: ctx.tenant.id,
      userId: profile.id,
      role: parsed.data.role,
      outletAccesses:
        validOutlets.length > 0
          ? {
              create: validOutlets.map((o) => ({ outletId: o.id })),
            }
          : undefined,
    },
  });

  revalidatePath("/app/team");
  revalidatePath("/app/dashboard");
  return { success: true };
}

export async function updateMemberRoleAction(input: {
  memberId: string;
  role: "OWNER" | "MANAGER" | "CASHIER" | "WAREHOUSE";
  outletIds: string[];
}) {
  const ctx = await requirePermission("settings.billing_and_team");
  const target = await prisma.tenantMember.findFirst({
    where: { id: input.memberId, tenantId: ctx.tenant.id },
  });

  if (!target) {
    return { error: "Anggota tidak ditemukan." };
  }

  if (target.role === "OWNER" && input.role !== "OWNER") {
    const ownerCount = await prisma.tenantMember.count({
      where: { tenantId: ctx.tenant.id, role: "OWNER", isActive: true },
    });
    if (ownerCount <= 1) {
      return { error: "Toko wajib memiliki minimal 1 Owner aktif." };
    }
  }

  const validOutlets = await prisma.outlet.findMany({
    where: {
      tenantId: ctx.tenant.id,
      id: { in: input.outletIds },
    },
    select: { id: true },
  });

  await prisma.$transaction(async (tx) => {
    await tx.tenantMember.update({
      where: { id: target.id },
      data: { role: input.role },
    });

    await tx.memberOutletAccess.deleteMany({
      where: { tenantMemberId: target.id },
    });

    if (validOutlets.length > 0) {
      await tx.memberOutletAccess.createMany({
        data: validOutlets.map((o) => ({
          tenantMemberId: target.id,
          outletId: o.id,
        })),
      });
    }
  });

  revalidatePath("/app/team");
  return { success: true };
}

export async function toggleMemberActiveAction(memberId: string) {
  const ctx = await requirePermission("settings.billing_and_team");
  if (memberId === ctx.activeMembership.id) {
    return { error: "Anda tidak dapat menonaktifkan akun Anda sendiri." };
  }

  const target = await prisma.tenantMember.findFirst({
    where: { id: memberId, tenantId: ctx.tenant.id },
  });
  if (!target) {
    return { error: "Anggota tidak ditemukan." };
  }

  await prisma.tenantMember.update({
    where: { id: target.id },
    data: { isActive: !target.isActive },
  });

  revalidatePath("/app/team");
  return { success: true };
}
