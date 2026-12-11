import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/tenant-context";
import { hasPermission } from "@/lib/rbac/permissions";
import {
  PosClient,
  type PosProductItem,
  type PosSaleRecord,
} from "@/components/pos/pos-client";

export default async function PosPage() {
  const ctx = await requirePermission("pos.access");
  const outlet = ctx.activeOutlet;

  if (!outlet) {
    return (
      <div className="rounded-lg border border-border bg-white p-6 text-sm text-muted-foreground">
        Tidak ada cabang aktif. Silakan buat atau pilih cabang terlebih dahulu.
      </div>
    );
  }

  const [openShift, lastClosedShift, categories, rawVariants, rawSales, cashierProfile] =
    await Promise.all([
      prisma.cashierShift.findFirst({
        where: {
          tenantId: ctx.tenant.id,
          outletId: outlet.id,
          cashierMemberId: ctx.activeMembership.id,
          status: "OPEN",
        },
        include: {
          sales: {
            where: {
              paymentMethod: "CASH",
              status: "COMPLETED",
            },
            select: { totalAmount: true },
          },
        },
      }),
      prisma.cashierShift.findFirst({
        where: {
          tenantId: ctx.tenant.id,
          outletId: outlet.id,
          status: "CLOSED",
        },
        include: {
          cashierMember: { include: { user: true } },
        },
        orderBy: { closedAt: "desc" },
      }),
      prisma.category.findMany({
        where: { tenantId: ctx.tenant.id },
        orderBy: { name: "asc" },
      }),
      prisma.productVariant.findMany({
        where: {
          tenantId: ctx.tenant.id,
          product: { isActive: true },
        },
        include: {
          product: true,
          outletStocks: {
            where: { outletId: outlet.id },
            take: 1,
          },
        },
        orderBy: [{ product: { name: "asc" } }, { name: "asc" }],
      }),
      prisma.sale.findMany({
        where: {
          tenantId: ctx.tenant.id,
          outletId: outlet.id,
        },
        include: {
          items: true,
          cashierMember: {
            include: { user: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.userProfile.findUnique({
        where: { id: ctx.user.id },
      }),
    ]);

  const cashSalesTotal = openShift
    ? openShift.sales.reduce((sum, s) => sum + s.totalAmount, 0)
    : 0;

  const products: PosProductItem[] = rawVariants.map((v) => ({
    variantId: v.id,
    productName: v.product.name,
    variantName: v.name,
    categoryId: v.product.categoryId,
    sku: v.sku ?? v.product.sku,
    barcode: v.barcode ?? v.product.barcode,
    sellingPrice: v.sellingPrice,
    stock: v.outletStocks[0]?.quantity ?? 0,
    unit: v.product.unit,
  }));

  const recentSales: PosSaleRecord[] = rawSales.map((s) => ({
    id: s.id,
    invoiceNumber: s.invoiceNumber,
    subtotal: s.subtotal,
    discountAmount: s.discountAmount,
    totalAmount: s.totalAmount,
    paymentMethod: s.paymentMethod,
    paidAmount: s.paidAmount,
    changeAmount: s.changeAmount,
    status: s.status,
    voidReason: s.voidReason,
    cashierName: s.cashierMember.user.fullName,
    createdAt: s.createdAt.toISOString(),
    items: s.items.map((i) => ({
      id: i.id,
      productNameSnapshot: i.productNameSnapshot,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      subtotal: i.subtotal,
    })),
  }));

  return (
    <PosClient
      tenantId={ctx.tenant.id}
      outletId={outlet.id}
      tenantName={ctx.tenant.name}
      outletName={outlet.name}
      outletAddress={outlet.address}
      cashierName={cashierProfile?.fullName ?? ctx.user.email ?? "Kasir"}
      canVoid={hasPermission(ctx.role, "pos.void_sale")}
      activeShift={
        openShift
          ? {
              id: openShift.id,
              openingCash: openShift.openingCash,
              openedAt: openShift.openedAt.toISOString(),
              cashSalesTotal,
            }
          : null
      }
      lastClosedShift={
        lastClosedShift
          ? {
              cashierName: lastClosedShift.cashierMember.user.fullName,
              closedAt: (lastClosedShift.closedAt ?? lastClosedShift.openedAt).toISOString(),
              expectedCash: lastClosedShift.expectedCash ?? 0,
              actualCash: lastClosedShift.actualCash ?? 0,
            }
          : null
      }
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      products={products}
      recentSales={recentSales}
    />
  );
}
