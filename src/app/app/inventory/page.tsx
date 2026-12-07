import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/tenant-context";
import { hasPermission } from "@/lib/rbac/permissions";
import { checkQuota } from "@/lib/quota/check-quota";
import {
  InventoryClient,
  type InventoryVariantItem,
  type StockMovementItem,
} from "@/components/inventory/inventory-client";

export default async function InventoryPage() {
  const ctx = await requirePermission("inventory.view");
  const outletId = ctx.activeOutlet?.id;

  if (!outletId) {
    return (
      <div className="rounded-lg border border-border bg-white p-6 text-sm text-muted-foreground">
        Tidak ada cabang aktif. Silakan buat atau pilih cabang terlebih dahulu.
      </div>
    );
  }

  const [categories, rawVariants, rawMovements, quota] = await Promise.all([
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
        product: {
          include: { category: true },
        },
        outletStocks: {
          where: { outletId },
          take: 1,
        },
      },
      orderBy: [{ product: { name: "asc" } }, { name: "asc" }],
    }),
    prisma.stockMovement.findMany({
      where: {
        tenantId: ctx.tenant.id,
        outletId,
      },
      include: {
        variant: {
          include: { product: true },
        },
        createdBy: {
          include: { user: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    checkQuota(ctx.tenant.id, "PRODUCTS", ctx.tenant.plan),
  ]);

  const variants: InventoryVariantItem[] = rawVariants.map((v) => {
    const stock = v.outletStocks[0];
    return {
      id: v.id,
      productId: v.productId,
      productName: v.product.name,
      variantName: v.name,
      categoryId: v.product.categoryId,
      categoryName: v.product.category?.name ?? null,
      unit: v.product.unit,
      sku: v.sku ?? v.product.sku,
      barcode: v.barcode ?? v.product.barcode,
      costPrice: v.costPrice,
      sellingPrice: v.sellingPrice,
      quantity: stock?.quantity ?? 0,
      minStockAlert: stock?.minStockAlert ?? 5,
    };
  });

  const movements: StockMovementItem[] = rawMovements.map((m) => ({
    id: m.id,
    productName: m.variant.product.name,
    variantName: m.variant.name,
    type: m.type,
    quantityDelta: m.quantityDelta,
    notes: m.notes,
    createdByName: m.createdBy?.user.fullName ?? "Sistem",
    createdAt: m.createdAt.toISOString(),
  }));

  return (
    <InventoryClient
      outletName={ctx.activeOutlet.name}
      canManage={hasPermission(ctx.role, "inventory.manage")}
      canOpname={hasPermission(ctx.role, "inventory.opname")}
      quota={{
        current: quota.current,
        max: quota.max,
        planName: quota.planName,
      }}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      variants={variants}
      movements={movements}
    />
  );
}
