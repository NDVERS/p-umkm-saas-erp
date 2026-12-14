import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/tenant-context";
import { hasPermission } from "@/lib/rbac/permissions";
import { getJakartaDateString } from "@/lib/utils";
import {
  AttendanceClient,
  type AttendanceRecordItem,
  type TeamPinItem,
} from "@/components/attendance/attendance-client";

export default async function AttendancePage() {
  const ctx = await requirePermission("attendance.clock_self");
  const outlet = ctx.activeOutlet;

  if (!outlet) {
    return (
      <div className="rounded-lg border border-border bg-white p-6 text-sm text-muted-foreground">
        Tidak ada cabang aktif. Silakan buat atau pilih cabang terlebih dahulu.
      </div>
    );
  }

  const today = getJakartaDateString();

  const canViewAll = hasPermission(ctx.role, "attendance.view_all");
  const canUseKiosk = hasPermission(ctx.role, "attendance.kiosk_terminal");

  const [myTodayLog, rawLogs, rawMembers] = await Promise.all([
    prisma.attendanceLog.findUnique({
      where: {
        tenantId_memberId_date: {
          tenantId: ctx.tenant.id,
          memberId: ctx.activeMembership.id,
          date: today,
        },
      },
    }),
    canViewAll
      ? prisma.attendanceLog.findMany({
          where: {
            tenantId: ctx.tenant.id,
            outletId: outlet.id,
          },
          include: {
            member: {
              include: { user: true },
            },
          },
          orderBy: [{ date: "desc" }, { clockInAt: "desc" }],
          take: 100,
        })
      : Promise.resolve([]),
    canViewAll
      ? prisma.tenantMember.findMany({
          where: {
            tenantId: ctx.tenant.id,
            isActive: true,
            OR: [
              { role: "OWNER" },
              { outletAccesses: { none: {} } },
              { outletAccesses: { some: { outletId: outlet.id } } },
            ],
          },
          include: { user: true },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const logs: AttendanceRecordItem[] = rawLogs.map((l) => ({
    id: l.id,
    date: l.date,
    employeeName: l.member.user.fullName,
    role: l.member.role,
    clockInAt: l.clockInAt.toISOString(),
    clockOutAt: l.clockOutAt ? l.clockOutAt.toISOString() : null,
    clockInMode: l.clockInMode,
    isWithinGeofence: l.isWithinGeofence,
    status: l.status,
    notes: l.notes,
  }));

  const teamMembers: TeamPinItem[] = rawMembers.map((m) => ({
    memberId: m.id,
    fullName: m.user.fullName,
    role: m.role,
    hasPin: Boolean(m.pinHash),
  }));

  return (
    <AttendanceClient
      outletName={outlet.name}
      currentMemberId={ctx.activeMembership.id}
      canUseKiosk={canUseKiosk}
      canViewAll={canViewAll}
      geofence={{
        latitude: outlet.latitude,
        longitude: outlet.longitude,
        radiusMeters: outlet.geofenceRadiusMeters ?? 100,
      }}
      myTodayLog={
        myTodayLog
          ? {
              clockInAt: myTodayLog.clockInAt.toISOString(),
              clockOutAt: myTodayLog.clockOutAt
                ? myTodayLog.clockOutAt.toISOString()
                : null,
              clockInMode: myTodayLog.clockInMode,
            }
          : null
      }
      logs={logs}
      teamMembers={teamMembers}
    />
  );
}
