import { prisma } from "@/lib/db/prisma";
import { getTenantContext } from "@/lib/auth/tenant-context";
import { checkQuota } from "@/lib/quota/check-quota";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayDateStr = todayStart.toISOString().slice(0, 10);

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
      checkQuota(ctx.tenant.id, "OUTLETS"),
      checkQuota(ctx.tenant.id, "PRODUCTS"),
      checkQuota(ctx.tenant.id, "USERS"),
    ]);

  const omzetHariIni = todaySalesAgg._sum.totalAmount ?? 0;
  const transaksiHariIni = todaySalesAgg._count.id ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Dashboard {ctx.tenant.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Cabang aktif: <span className="font-medium text-zinc-900">{ctx.activeOutlet?.name ?? "-"}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={ctx.tenant.subscriptionStatus === "TRIAL" ? "warning" : "success"}>
            {ctx.tenant.plan.name} ({ctx.tenant.subscriptionStatus})
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Omzet Hari Ini</CardDescription>
            <CardTitle className="text-2xl">{formatRupiah(omzetHariIni)}</CardTitle>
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
            <CardTitle className="text-2xl">{lowStockCount} SKU</CardTitle>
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
            <CardTitle className="text-2xl">{todayAttendanceCount} Karyawan</CardTitle>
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
            <CardTitle className="text-base font-semibold">
              {outletQuota.current}/{outletQuota.max === 0 ? "∞" : outletQuota.max} Cabang
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-0.5 text-xs text-muted-foreground">
            <p>
              Produk: {productQuota.current}/{productQuota.max === 0 ? "∞" : productQuota.max}
            </p>
            <p>
              Karyawan: {userQuota.current}/{userQuota.max === 0 ? "∞" : userQuota.max}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
