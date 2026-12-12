import Link from "next/link";
import { AlertTriangle, ClipboardCheck, FileBarChart2, Package, ShoppingCart } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { getTenantContext } from "@/lib/auth/tenant-context";
import { hasPermission } from "@/lib/rbac/permissions";
import { checkQuota } from "@/lib/quota/check-quota";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default async function DashboardPage() {
  const ctx = await getTenantContext();
  const outletId = ctx.activeOutlet?.id;

  const wibFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  });
  const todayDateStr = wibFormatter.format(new Date());
  const todayStart = new Date(`${todayDateStr}T00:00:00+07:00`);

  const [todaySalesAgg, lowStockCount, todayAttendanceCount, outletQuota, productQuota, userQuota] =
    await Promise.all([
      outletId
        ? prisma.sale.aggregate({
            where: {
              tenantId: ctx.tenant.id,
              outletId,
              status: "COMPLETED",
              createdAt: { gte: todayStart },
            },
            _sum: { totalAmount: true },
            _count: { id: true },
          })
        : Promise.resolve({ _sum: { totalAmount: 0 }, _count: { id: 0 } }),
      outletId
        ? prisma.outletStock.count({
            where: {
              tenantId: ctx.tenant.id,
              outletId,
              quantity: { lte: 5 },
            },
          })
        : Promise.resolve(0),
      outletId
        ? prisma.attendanceLog.count({
            where: {
              tenantId: ctx.tenant.id,
              outletId,
              date: todayDateStr,
            },
          })
        : Promise.resolve(0),
      checkQuota(ctx.tenant.id, "OUTLETS", ctx.tenant.plan),
      checkQuota(ctx.tenant.id, "PRODUCTS", ctx.tenant.plan),
      checkQuota(ctx.tenant.id, "USERS", ctx.tenant.plan),
    ]);

  const omzetHariIni = todaySalesAgg._sum.totalAmount ?? 0;
  const transaksiHariIni = todaySalesAgg._count.id ?? 0;

  // Hitung pengingat kuota (>= 80%) & sisa masa trial (<= 3 hari WIB) khusus OWNER
  const isOwner = ctx.role === "OWNER";
  const quotaWarnings: string[] = [];
  if (isOwner) {
    for (const item of [
      { label: "Cabang", q: outletQuota },
      { label: "Produk", q: productQuota },
      { label: "Karyawan", q: userQuota },
    ]) {
      if (item.q.max > 0 && item.q.current / item.q.max >= 0.8) {
        quotaWarnings.push(`${item.label} ${item.q.current}/${item.q.max}`);
      }
    }
  }

  let trialDaysLeft: number | null = null;
  if (isOwner && ctx.tenant.subscriptionStatus === "TRIAL" && ctx.tenant.trialEndsAt) {
    const trialEndWibStr = wibFormatter.format(ctx.tenant.trialEndsAt);
    const diffMs =
      Date.parse(`${trialEndWibStr}T00:00:00+07:00`) -
      Date.parse(`${todayDateStr}T00:00:00+07:00`);
    trialDaysLeft = Math.round(diffMs / 86_400_000);
  }
  const showTrialWarning = trialDaysLeft !== null && trialDaysLeft <= 3;
  const showOwnerReminder = isOwner && (quotaWarnings.length > 0 || showTrialWarning);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Dashboard {ctx.tenant.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Cabang aktif:{" "}
            <span className="font-medium text-zinc-900">{ctx.activeOutlet?.name ?? "-"}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={ctx.tenant.subscriptionStatus === "TRIAL" ? "warning" : "success"}>
            {ctx.tenant.plan.name} ({ctx.tenant.subscriptionStatus})
          </Badge>
        </div>
      </div>

      {showOwnerReminder && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-semibold">Pengingat Paket {ctx.tenant.plan.name}</p>
              <p className="text-xs text-amber-900">
                {quotaWarnings.length > 0 && (
                  <span>
                    Kuota mendekati/mencapai batas: <strong className="tabular-nums">{quotaWarnings.join(", ")}</strong>.{" "}
                  </span>
                )}
                {showTrialWarning && (
                  <span>
                    {trialDaysLeft! <= 0
                      ? "Masa trial 14 hari Anda telah berakhir."
                      : `Sisa masa trial Anda ${trialDaysLeft} hari lagi.`}
                  </span>
                )}
              </p>
            </div>
          </div>
          <Link
            href="/app/settings/billing"
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "shrink-0 bg-white",
            })}
          >
            Kelola / Upgrade Paket
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Omzet Hari Ini</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{formatRupiah(omzetHariIni)}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Dari {transaksiHariIni} transaksi selesai
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Stok Menipis</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{lowStockCount} SKU</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Stok &le; 5 unit di cabang ini
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Absensi Hari Ini</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{todayAttendanceCount} Karyawan</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Tercatat hadir di {ctx.activeOutlet?.name ?? "cabang"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Kuota Paket {ctx.tenant.plan.name}</CardDescription>
            <CardTitle className="text-base font-semibold tabular-nums">
              {outletQuota.current}/{outletQuota.max === 0 ? "∞" : outletQuota.max} Cabang
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-0.5 text-xs tabular-nums text-muted-foreground">
            <p>
              Produk: {productQuota.current}/{productQuota.max === 0 ? "∞" : productQuota.max}
            </p>
            <p>
              Karyawan: {userQuota.current}/{userQuota.max === 0 ? "∞" : userQuota.max}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Aksi Cepat</CardTitle>
          <CardDescription>
            Pintasan menu operasional harian untuk {ctx.activeOutlet?.name ?? "cabang aktif"}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2.5">
          {hasPermission(ctx.role, "pos.access") && (
            <Link href="/app/pos" className={buttonVariants({ size: "sm" })}>
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              Buka Kasir POS
            </Link>
          )}
          {hasPermission(ctx.role, "inventory.view") && (
            <Link
              href="/app/inventory"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Package className="h-4 w-4" aria-hidden="true" />
              Stok &amp; Produk
            </Link>
          )}
          {hasPermission(ctx.role, "attendance.clock_self") && (
            <Link
              href="/app/attendance"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              Absensi Karyawan
            </Link>
          )}
          {hasPermission(ctx.role, "report.view_sales") && (
            <Link
              href="/app/reports"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <FileBarChart2 className="h-4 w-4" aria-hidden="true" />
              Laporan &amp; Export
            </Link>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
