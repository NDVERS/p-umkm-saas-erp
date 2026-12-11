"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  ACTIVE_OUTLET_COOKIE,
  ACTIVE_TENANT_COOKIE,
  getTenantContext,
} from "@/lib/auth/tenant-context";

export async function switchTenantAction(tenantId: string) {
  const ctx = await getTenantContext();
  const target = ctx.memberships.find((m) => m.tenantId === tenantId);
  if (!target) {
    throw new Error("Anda tidak tergabung di workspace tersebut.");
  }

  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";
  cookieStore.set(ACTIVE_TENANT_COOKIE, target.tenantId, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
  });

  const firstOutlet = target.tenant.outlets[0];
  if (firstOutlet) {
    cookieStore.set(ACTIVE_OUTLET_COOKIE, firstOutlet.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/",
    });
  } else {
    cookieStore.delete(ACTIVE_OUTLET_COOKIE);
  }

  redirect("/app/dashboard");
}

export async function switchOutletAction(outletId: string) {
  const ctx = await getTenantContext();
  const allowed = ctx.accessibleOutlets.some((o) => o.id === outletId);
  if (!allowed) {
    throw new Error("Anda tidak memiliki akses ke cabang tersebut.");
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_OUTLET_COOKIE, outletId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });

  redirect("/app/dashboard");
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_TENANT_COOKIE);
  cookieStore.delete(ACTIVE_OUTLET_COOKIE);
  redirect("/login");
}
