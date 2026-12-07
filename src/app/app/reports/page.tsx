import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/tenant-context";
import { hasPermission } from "@/lib/rbac/permissions";
import { ReportsClient } from "@/components/reports/reports-client";

export default async function ReportsPage() {
  const ctx = await requirePermission("report.view_sales");
  const outlet = ctx.activeOutlet;

  if (!outlet) {
    return (
      <div className="rounded-lg border border-border bg-white p-6 text-sm text-muted-foreground">
        Tidak ada cabang aktif.
      </div>
    );
  }

  const now = new Date();
  const wibFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
  const defaultTo = wibFormatter.format(now);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const defaultFrom = wibFormatter.format(thirtyDaysAgo);
  const thirtyDaysAgoStart = new Date(`${defaultFrom}T00:00:00+07:00`);

  const [sales, stocks, attendanceCount] = await Promise.all([
    prisma.sale.findMany({
      where: {
        tenantId: ctx.tenant.id,
        outletId: outlet.id,
        status: "COMPLETED",
        createdAt: { gte: thirtyDaysAgoStart },
      },
      include: { items: true },
    }),
    prisma.outletStock.findMany({
      where: {
        tenantId: ctx.tenant.id,
        outletId: outlet.id,
        variant: { product: { isActive: true } },
      },
      include: { variant: true },
    }),
    prisma.attendanceLog.count({
      where: {
        tenantId: ctx.tenant.id,
        outletId: outlet.id,
        date: { gte: defaultFrom, lte: defaultTo },
      },
    }),
  ]);

  const totalRevenue = sales.reduce((acc, s) => acc + s.totalAmount, 0);
  const totalHpp = sales.reduce(
    (acc, s) =>
      acc +
      s.items.reduce((itemSum, i) => itemSum + i.costPriceSnapshot * i.quantity, 0),
    0
  );
  const stockValuation = stocks.reduce(
    (acc, st) => acc + st.quantity * st.variant.costPrice,
    0
  );

  return (
    <ReportsClient
      outletName={outlet.name}
      canViewProfit={hasPermission(ctx.role, "report.view_profit_hpp")}
      canExport={hasPermission(ctx.role, "report.export")}
      summary={{
        totalRevenue,
        totalHpp,
        grossProfit: totalRevenue - totalHpp,
        salesCount: sales.length,
        stockValuation,
        attendanceCount,
      }}
      defaultFrom={defaultFrom}
      defaultTo={defaultTo}
    />
  );
}
