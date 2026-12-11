"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { createClient } from "@/lib/supabase/server";
import {
  ACTIVE_OUTLET_COOKIE,
  ACTIVE_TENANT_COOKIE,
} from "@/lib/auth/tenant-context";

const onboardingSchema = z.object({
  businessName: z.string().trim().min(2, "Nama toko minimal 2 karakter").max(80),
  outletName: z.string().trim().min(2, "Nama cabang minimal 2 karakter").max(80),
  outletAddress: z.string().trim().max(200).optional(),
});

function toSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "toko"}-${suffix}`;
}

export async function createWorkspaceAction(
  _prevState: { error?: string } | null,
  formData: FormData
) {
  const parsed = onboardingSchema.safeParse({
    businessName: formData.get("businessName"),
    outletName: formData.get("outletName"),
    outletAddress: formData.get("outletAddress") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    redirect("/login");
  }

  const fullName =
    (user.user_metadata?.full_name as string | undefined) ||
    user.email.split("@")[0] ||
    "Owner";

  const { tenant, outlet } = await prisma.$transaction(async (tx) => {
    await tx.userProfile.upsert({
      where: { id: user.id },
      update: { email: user.email!, fullName },
      create: {
        id: user.id,
        email: user.email!,
        fullName,
      },
    });

    const freePlan = await tx.plan.upsert({
      where: { code: "FREE" },
      update: {},
      create: {
        code: "FREE",
        name: "Starter (Gratis)",
        priceMonthly: 0,
        maxOutlets: 1,
        maxProducts: 50,
        maxUsers: 3,
      },
    });

    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 14);

    const createdTenant = await tx.tenant.create({
      data: {
        name: parsed.data.businessName,
        slug: toSlug(parsed.data.businessName),
        planId: freePlan.id,
        subscriptionStatus: "TRIAL",
        trialEndsAt,
      },
    });

    const createdOutlet = await tx.outlet.create({
      data: {
        tenantId: createdTenant.id,
        name: parsed.data.outletName,
        address: parsed.data.outletAddress,
      },
    });

    await tx.tenantMember.create({
      data: {
        tenantId: createdTenant.id,
        userId: user.id,
        role: "OWNER",
      },
    });

    return { tenant: createdTenant, outlet: createdOutlet };
  });

  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";
  cookieStore.set(ACTIVE_TENANT_COOKIE, tenant.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
  });
  cookieStore.set(ACTIVE_OUTLET_COOKIE, outlet.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
  });

  revalidatePath("/app", "layout");
  redirect("/app/dashboard");
}
