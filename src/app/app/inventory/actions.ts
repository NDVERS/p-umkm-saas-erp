"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/tenant-context";
import { checkQuota } from "@/lib/quota/check-quota";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter").max(60),
});

const variantInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  sku: z.string().trim().max(50).optional(),
  barcode: z.string().trim().max(60).optional(),
  costPrice: z.coerce.number().int().min(0),
  sellingPrice: z.coerce.number().int().min(0),
  initialStock: z.coerce.number().int().min(0).default(0),
  minStockAlert: z.coerce.number().int().min(0).default(5),
});

const createProductSchema = z.object({
  name: z.string().trim().min(2, "Nama produk minimal 2 karakter").max(120),
  categoryId: z.string().trim().optional(),
  unit: z.string().trim().min(1).max(20).default("pcs"),
  hasVariants: z.boolean().default(false),
  variants: z.array(variantInputSchema).min(1, "Minimal 1 varian produk"),
});

const stockAdjustmentSchema = z.object({
  variantId: z.string().min(1),
  type: z.enum(["IN", "OUT", "ADJUSTMENT"]),
  quantity: z.coerce.number().int().min(1, "Jumlah minimal 1"),
  notes: z.string().trim().max(200).optional(),
});

const stockOpnameSchema = z.object({
  variantId: z.string().min(1),
  actualQuantity: z.coerce.number().int().min(0, "Stok fisik tidak boleh negatif"),
  notes: z.string().trim().max(200).optional(),
});

export async function createCategoryAction(name: string) {
  const ctx = await requirePermission("inventory.manage");
  const parsed = categorySchema.safeParse({ name });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Kategori tidak valid." };
  }

  const existing = await prisma.category.findUnique({
    where: {
      tenantId_name: {
        tenantId: ctx.tenant.id,
        name: parsed.data.name,
      },
    },
  });

  if (existing) {
    return { error: "Kategori dengan nama tersebut sudah ada." };
  }

  const category = await prisma.category.create({
    data: {
      tenantId: ctx.tenant.id,
      name: parsed.data.name,
    },
  });

  revalidatePath("/app/inventory");
  return { success: true, category };
}

export async function createProductAction(input: z.infer<typeof createProductSchema>) {
  const ctx = await requirePermission("inventory.manage");
  if (!ctx.activeOutlet) {
    return { error: "Pilih cabang aktif terlebih dahulu." };
  }

  const quota = await checkQuota(ctx.tenant.id, "PRODUCTS");
  if (!quota.allowed) {
    return {
      error: `Kuota produk paket ${quota.planName} sudah penuh (${quota.current}/${quota.max}). Upgrade paket untuk menambah produk.`,
    };
  }

  const parsed = createProductSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data produk tidak valid." };
  }

  const outletId = ctx.activeOutlet.id;
  const firstVariant = parsed.data.variants[0];

  await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        tenantId: ctx.tenant.id,
        categoryId: parsed.data.categoryId || null,
        name: parsed.data.name,
        sku: firstVariant.sku || null,
        barcode: firstVariant.barcode || null,
        unit: parsed.data.unit,
        hasVariants: parsed.data.hasVariants,
      },
    });

    for (const v of parsed.data.variants) {
      const variant = await tx.productVariant.create({
        data: {
          tenantId: ctx.tenant.id,
          productId: product.id,
          name: v.name,
          sku: v.sku || null,
          barcode: v.barcode || null,
          costPrice: v.costPrice,
          sellingPrice: v.sellingPrice,
        },
      });

      await tx.outletStock.create({
        data: {
          tenantId: ctx.tenant.id,
          outletId,
          variantId: variant.id,
          quantity: v.initialStock,
          minStockAlert: v.minStockAlert,
        },
      });

      if (v.initialStock > 0) {
        await tx.stockMovement.create({
          data: {
            tenantId: ctx.tenant.id,
            outletId,
            variantId: variant.id,
            type: "IN",
            quantityDelta: v.initialStock,
            notes: "Stok awal produk",
            createdById: ctx.activeMembership.id,
          },
        });
      }
    }
  });

  revalidatePath("/app/inventory");
  revalidatePath("/app/dashboard");
  return { success: true };
}

export async function archiveProductAction(productId: string) {
  const ctx = await requirePermission("inventory.manage");
  await prisma.product.updateMany({
    where: {
      id: productId,
      tenantId: ctx.tenant.id,
    },
    data: { isActive: false },
  });

  revalidatePath("/app/inventory");
  revalidatePath("/app/dashboard");
  return { success: true };
}

export async function adjustStockAction(input: z.infer<typeof stockAdjustmentSchema>) {
  const ctx = await requirePermission("inventory.manage");
  if (!ctx.activeOutlet) {
    return { error: "Pilih cabang aktif terlebih dahulu." };
  }

  const parsed = stockAdjustmentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data mutasi stok tidak valid." };
  }

  const outletId = ctx.activeOutlet.id;
  const variant = await prisma.productVariant.findFirst({
    where: { id: parsed.data.variantId, tenantId: ctx.tenant.id },
  });

  if (!variant) {
    return { error: "Varian produk tidak ditemukan." };
  }

  const delta =
    parsed.data.type === "OUT" ? -parsed.data.quantity : parsed.data.quantity;

  const result = await prisma.$transaction(async (tx) => {
    const stock = await tx.outletStock.upsert({
      where: {
        outletId_variantId: {
          outletId,
          variantId: variant.id,
        },
      },
      update: {},
      create: {
        tenantId: ctx.tenant.id,
        outletId,
        variantId: variant.id,
        quantity: 0,
      },
    });

    const nextQty = stock.quantity + delta;
    if (nextQty < 0) {
      return { error: `Stok tidak mencukupi (tersedia: ${stock.quantity}).` };
    }

    await tx.outletStock.update({
      where: { id: stock.id },
      data: { quantity: nextQty },
    });

    await tx.stockMovement.create({
      data: {
        tenantId: ctx.tenant.id,
        outletId,
        variantId: variant.id,
        type: parsed.data.type,
        quantityDelta: delta,
        notes: parsed.data.notes || `Mutasi manual (${parsed.data.type})`,
        createdById: ctx.activeMembership.id,
      },
    });

    return { success: true };
  });

  revalidatePath("/app/inventory");
  revalidatePath("/app/dashboard");
  return result;
}

export async function submitStockOpnameAction(input: z.infer<typeof stockOpnameSchema>) {
  const ctx = await requirePermission("inventory.opname");
  if (!ctx.activeOutlet) {
    return { error: "Pilih cabang aktif terlebih dahulu." };
  }

  const parsed = stockOpnameSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data stok opname tidak valid." };
  }

  const outletId = ctx.activeOutlet.id;
  const variant = await prisma.productVariant.findFirst({
    where: { id: parsed.data.variantId, tenantId: ctx.tenant.id },
  });

  if (!variant) {
    return { error: "Varian produk tidak ditemukan." };
  }

  await prisma.$transaction(async (tx) => {
    const stock = await tx.outletStock.upsert({
      where: {
        outletId_variantId: {
          outletId,
          variantId: variant.id,
        },
      },
      update: {},
      create: {
        tenantId: ctx.tenant.id,
        outletId,
        variantId: variant.id,
        quantity: 0,
      },
    });

    const delta = parsed.data.actualQuantity - stock.quantity;

    await tx.outletStock.update({
      where: { id: stock.id },
      data: { quantity: parsed.data.actualQuantity },
    });

    if (delta !== 0) {
      await tx.stockMovement.create({
        data: {
          tenantId: ctx.tenant.id,
          outletId,
          variantId: variant.id,
          type: "OPNAME",
          quantityDelta: delta,
          notes:
            parsed.data.notes ||
            `Stok opname: sistem ${stock.quantity} -> fisik ${parsed.data.actualQuantity}`,
          createdById: ctx.activeMembership.id,
        },
      });
    }
  });

  revalidatePath("/app/inventory");
  revalidatePath("/app/dashboard");
  return { success: true };
}
