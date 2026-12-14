"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/tenant-context";
import { hasPermission } from "@/lib/rbac/permissions";
import { haversineMeters } from "@/lib/attendance/geo";
import { hashPin, verifyPin } from "@/lib/attendance/pin";
import { getJakartaDateString } from "@/lib/utils";

const MAX_KIOSK_ATTEMPTS = 5;
const KIOSK_COOLDOWN_MS = 60_000;

const globalForRateLimit = globalThis as unknown as {
  kioskPinAttempts?: Map<string, { count: number; lockedUntil: number }>;
};
const kioskPinAttempts =
  globalForRateLimit.kioskPinAttempts ??
  (globalForRateLimit.kioskPinAttempts = new Map());

const mobileClockInSchema = z.object({
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  notes: z.string().trim().max(200).optional(),
});

const pinSchema = z
  .string()
  .trim()
  .regex(/^\d{4,6}$/, "PIN harus terdiri dari 4 sampai 6 digit angka");

const geofenceSchema = z.object({
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  geofenceRadiusMeters: z.coerce.number().int().min(10).max(5000).default(100),
});

export async function mobileClockInAction(input: z.infer<typeof mobileClockInSchema>) {
  const ctx = await requirePermission("attendance.clock_self");
  const outlet = ctx.activeOutlet;
  if (!outlet) {
    return { error: "Pilih cabang aktif terlebih dahulu." };
  }

  const parsed = mobileClockInSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Data lokasi tidak valid." };
  }

  const today = getJakartaDateString();
  const existing = await prisma.attendanceLog.findUnique({
    where: {
      tenantId_memberId_date: {
        tenantId: ctx.tenant.id,
        memberId: ctx.activeMembership.id,
        date: today,
      },
    },
  });

  if (existing) {
    return { error: "Anda sudah melakukan Clock-In hari ini." };
  }

  let isWithinGeofence: boolean | null = null;
  const hasOutletGeofence = outlet.latitude !== null && outlet.longitude !== null;

  if (hasOutletGeofence) {
    if (parsed.data.lat === null || parsed.data.lng === null) {
      return {
        error: "Cabang ini mengaktifkan Geofence GPS. Izinkan akses lokasi browser Anda untuk Clock-In.",
      };
    }

    const distance = haversineMeters(
      parsed.data.lat,
      parsed.data.lng,
      outlet.latitude!,
      outlet.longitude!
    );
    const maxRadius = outlet.geofenceRadiusMeters ?? 100;
    isWithinGeofence = distance <= maxRadius;

    if (!isWithinGeofence) {
      return {
        error: `Anda berada di luar area cabang (${distance}m dari lokasi, maksimal ${maxRadius}m).`,
      };
    }
  }

  await prisma.attendanceLog.create({
    data: {
      tenantId: ctx.tenant.id,
      outletId: outlet.id,
      memberId: ctx.activeMembership.id,
      date: today,
      clockInAt: new Date(),
      clockInMode: "MOBILE_GPS",
      clockInLat: parsed.data.lat,
      clockInLng: parsed.data.lng,
      isWithinGeofence,
      status: "PRESENT",
      notes: parsed.data.notes || null,
    },
  });

  revalidatePath("/app/attendance");
  revalidatePath("/app/dashboard");
  return { success: true };
}

export async function mobileClockOutAction() {
  const ctx = await requirePermission("attendance.clock_self");
  const outlet = ctx.activeOutlet;
  if (!outlet) {
    return { error: "Pilih cabang aktif terlebih dahulu." };
  }

  const today = getJakartaDateString();

  const existing = await prisma.attendanceLog.findUnique({
    where: {
      tenantId_memberId_date: {
        tenantId: ctx.tenant.id,
        memberId: ctx.activeMembership.id,
        date: today,
      },
    },
  });

  if (!existing) {
    return { error: "Anda belum melakukan Clock-In hari ini." };
  }
  if (existing.outletId !== outlet.id) {
    return {
      error: "Anda tercatat Clock-In di cabang lain hari ini. Pindah ke cabang tersebut untuk Clock-Out.",
    };
  }
  if (existing.clockOutAt) {
    return { error: "Anda sudah melakukan Clock-Out hari ini." };
  }

  await prisma.attendanceLog.update({
    where: { id: existing.id },
    data: { clockOutAt: new Date() },
  });

  revalidatePath("/app/attendance");
  return { success: true };
}

export async function kioskClockAction(pin: string) {
  const ctx = await requirePermission("attendance.kiosk_terminal");
  const outlet = ctx.activeOutlet;
  if (!outlet) {
    return { error: "Pilih cabang aktif terlebih dahulu." };
  }

  const rateKey = `${ctx.tenant.id}:${outlet.id}`;
  const now = Date.now();
  const rateState = kioskPinAttempts.get(rateKey);
  if (rateState && rateState.lockedUntil > now) {
    const remainingSec = Math.ceil((rateState.lockedUntil - now) / 1000);
    return {
      error: `Terlalu banyak percobaan PIN salah. Silakan tunggu ${remainingSec} detik sebelum mencoba lagi.`,
    };
  }

  const parsedPin = pinSchema.safeParse(pin);
  if (!parsedPin.success) {
    return { error: parsedPin.error.issues[0]?.message ?? "PIN tidak valid." };
  }

  const candidates = await prisma.tenantMember.findMany({
    where: {
      tenantId: ctx.tenant.id,
      isActive: true,
      pinHash: { not: null },
    },
    include: {
      user: true,
      outletAccesses: true,
    },
  });

  const matchedMember = candidates.find((m) => {
    const canAccessOutlet =
      m.role === "OWNER" ||
      m.outletAccesses.length === 0 ||
      m.outletAccesses.some((a) => a.outletId === outlet.id);

    if (!canAccessOutlet || !m.pinHash) return false;
    return verifyPin(parsedPin.data, m.pinHash);
  });

  if (!matchedMember) {
    const nextCount = (rateState && rateState.lockedUntil <= now ? rateState.count : 0) + 1;
    if (nextCount >= MAX_KIOSK_ATTEMPTS) {
      kioskPinAttempts.set(rateKey, {
        count: 0,
        lockedUntil: now + KIOSK_COOLDOWN_MS,
      });
      return {
        error: "Terlalu banyak percobaan PIN salah (5×). Kiosk dikunci sementara selama 60 detik.",
      };
    }
    kioskPinAttempts.set(rateKey, { count: nextCount, lockedUntil: 0 });
    return {
      error: `PIN tidak dikenali atau tidak memiliki akses ke cabang ini (percobaan ${nextCount}/${MAX_KIOSK_ATTEMPTS}).`,
    };
  }

  kioskPinAttempts.delete(rateKey);

  const today = getJakartaDateString();
  const existing = await prisma.attendanceLog.findUnique({
    where: {
      tenantId_memberId_date: {
        tenantId: ctx.tenant.id,
        memberId: matchedMember.id,
        date: today,
      },
    },
  });

  if (!existing) {
    await prisma.attendanceLog.create({
      data: {
        tenantId: ctx.tenant.id,
        outletId: outlet.id,
        memberId: matchedMember.id,
        date: today,
        clockInAt: new Date(),
        clockInMode: "KIOSK_PIN",
        status: "PRESENT",
      },
    });

    revalidatePath("/app/attendance");
    revalidatePath("/app/dashboard");
    return {
      success: true,
      actionType: "CLOCK_IN" as const,
      employeeName: matchedMember.user.fullName,
    };
  }

  if (!existing.clockOutAt) {
    await prisma.attendanceLog.update({
      where: { id: existing.id },
      data: { clockOutAt: new Date() },
    });

    revalidatePath("/app/attendance");
    return {
      success: true,
      actionType: "CLOCK_OUT" as const,
      employeeName: matchedMember.user.fullName,
    };
  }

  return {
    error: `${matchedMember.user.fullName} sudah menyelesaikan Clock-In dan Clock-Out hari ini.`,
  };
}

export async function setMemberPinAction(input: { memberId: string; pin: string }) {
  const ctx = await requirePermission("attendance.clock_self");
  const parsedPin = pinSchema.safeParse(input.pin);
  if (!parsedPin.success) {
    return { error: parsedPin.error.issues[0]?.message ?? "PIN tidak valid." };
  }

  const isSelf = input.memberId === ctx.activeMembership.id;
  const canManageAll = hasPermission(ctx.role, "attendance.view_all");

  if (!isSelf && !canManageAll) {
    return { error: "Anda hanya dapat mengubah PIN milik sendiri." };
  }

  const target = await prisma.tenantMember.findFirst({
    where: {
      id: input.memberId,
      tenantId: ctx.tenant.id,
    },
    include: { outletAccesses: true },
  });

  if (!target) {
    return { error: "Anggota tim tidak ditemukan." };
  }

  if (!isSelf && ctx.activeOutlet) {
    const hasOutletAccess =
      target.role === "OWNER" ||
      target.outletAccesses.length === 0 ||
      target.outletAccesses.some((a) => a.outletId === ctx.activeOutlet!.id);
    if (!hasOutletAccess) {
      return { error: "Anggota tim tidak memiliki akses ke cabang aktif." };
    }
  }

  await prisma.tenantMember.update({
    where: { id: target.id },
    data: { pinHash: hashPin(parsedPin.data) },
  });

  revalidatePath("/app/attendance");
  return { success: true };
}

export async function updateOutletGeofenceAction(input: z.infer<typeof geofenceSchema>) {
  const ctx = await requirePermission("attendance.view_all");
  const outlet = ctx.activeOutlet;
  if (!outlet) {
    return { error: "Pilih cabang aktif terlebih dahulu." };
  }

  const parsed = geofenceSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Koordinat atau radius geofence tidak valid." };
  }

  await prisma.outlet.updateMany({
    where: {
      id: outlet.id,
      tenantId: ctx.tenant.id,
    },
    data: {
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      geofenceRadiusMeters: parsed.data.geofenceRadiusMeters,
    },
  });

  revalidatePath("/app/attendance");
  return { success: true };
}
