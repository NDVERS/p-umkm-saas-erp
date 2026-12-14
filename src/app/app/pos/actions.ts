"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/auth/tenant-context";
import { getJakartaDateCode } from "@/lib/utils";

const openShiftSchema = z.object({
  openingCash: z.coerce.number().int().min(0, "Modal awal tidak boleh negatif"),
});

const closeShiftSchema = z.object({
  shiftId: z.string().min(1),
  actualCash: z.coerce.number().int().min(0, "Kas aktual tidak boleh negatif"),
  notes: z.string().trim().max(200).optional(),
});

const checkoutSchema = z.object({
  shiftId: z.string().min(1),
  paymentMethod: z.enum(["CASH", "QRIS", "TRANSFER", "DEBIT"]),
  discountPercent: z.coerce.number().min(0, "Diskon minimal 0%").max(100, "Diskon maksimal 100%").default(0),
  paidAmount: z.coerce.number().int().min(0),
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        quantity: z.coerce.number().int().min(1),
      })
    )
    .min(1, "Keranjang masih kosong"),
});

const voidSaleSchema = z.object({
  saleId: z.string().min(1),
  voidReason: z.string().trim().min(3, "Alasan void minimal 3 karakter").max(200),
});

export async function openShiftAction(openingCash: number) {
  const ctx = await requirePermission("pos.access");
  if (!ctx.activeOutlet) {
    return { error: "Pilih cabang aktif terlebih dahulu." };
  }

  const parsed = openShiftSchema.safeParse({ openingCash });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Modal awal tidak valid." };
  }

  const existingOpen = await prisma.cashierShift.findFirst({
    where: {
      tenantId: ctx.tenant.id,
      outletId: ctx.activeOutlet.id,
      cashierMemberId: ctx.activeMembership.id,
      status: "OPEN",
    },
  });

  if (existingOpen) {
    return { error: "Anda masih memiliki shift kasir yang aktif di cabang ini." };
  }

  const shift = await prisma.cashierShift.create({
    data: {
      tenantId: ctx.tenant.id,
      outletId: ctx.activeOutlet.id,
      cashierMemberId: ctx.activeMembership.id,
      openingCash: parsed.data.openingCash,
      status: "OPEN",
    },
  });

  revalidatePath("/app/pos");
  return { success: true, shift };
}

export async function closeShiftAction(input: z.infer<typeof closeShiftSchema>) {
  const ctx = await requirePermission("pos.access");
  if (!ctx.activeOutlet) {
    return { error: "Pilih cabang aktif terlebih dahulu." };
  }

  const parsed = closeShiftSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tutup shift tidak valid." };
  }

  const shift = await prisma.cashierShift.findFirst({
    where: {
      id: parsed.data.shiftId,
      tenantId: ctx.tenant.id,
      outletId: ctx.activeOutlet.id,
      cashierMemberId: ctx.activeMembership.id,
      status: "OPEN",
    },
  });

  if (!shift) {
    return { error: "Shift aktif tidak ditemukan." };
  }

  const cashSalesAgg = await prisma.sale.aggregate({
    where: {
      tenantId: ctx.tenant.id,
      shiftId: shift.id,
      paymentMethod: "CASH",
      status: "COMPLETED",
    },
    _sum: { totalAmount: true },
  });

  const expectedCash = shift.openingCash + (cashSalesAgg._sum.totalAmount ?? 0);

  await prisma.cashierShift.update({
    where: { id: shift.id },
    data: {
      status: "CLOSED",
      closedAt: new Date(),
      expectedCash,
      actualCash: parsed.data.actualCash,
      notes: parsed.data.notes || null,
    },
  });

  revalidatePath("/app/pos");
  return { success: true, expectedCash };
}

export async function checkoutSaleAction(input: z.infer<typeof checkoutSchema>) {
  const ctx = await requirePermission("pos.checkout");
  if (!ctx.activeOutlet) {
    return { error: "Pilih cabang aktif terlebih dahulu." };
  }

  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid." };
  }

  const outletId = ctx.activeOutlet.id;
  const shift = await prisma.cashierShift.findFirst({
    where: {
      id: parsed.data.shiftId,
      tenantId: ctx.tenant.id,
      outletId,
      cashierMemberId: ctx.activeMembership.id,
      status: "OPEN",
    },
  });

  if (!shift) {
    return { error: "Buka shift kasir terlebih dahulu sebelum melakukan transaksi." };
  }

  // Gabungkan item duplikat jika ada
  const mergedMap = new Map<string, number>();
  for (const item of parsed.data.items) {
    mergedMap.set(item.variantId, (mergedMap.get(item.variantId) ?? 0) + item.quantity);
  }
  const uniqueItems = Array.from(mergedMap.entries()).map(([variantId, quantity]) => ({
    variantId,
    quantity,
  }));

  try {
    const sale = await prisma.$transaction(async (tx) => {
      const variants = await tx.productVariant.findMany({
        where: {
          tenantId: ctx.tenant.id,
          id: { in: uniqueItems.map((i) => i.variantId) },
          product: { isActive: true },
        },
        include: { product: true },
      });

      if (variants.length !== uniqueItems.length) {
        throw new Error("Beberapa produk tidak ditemukan atau sudah diarsipkan.");
      }

      const variantMap = new Map(variants.map((v) => [v.id, v]));
      let subtotal = 0;

      const saleItemsData: Array<{
        tenantId: string;
        variantId: string;
        productNameSnapshot: string;
        costPriceSnapshot: number;
        unitPrice: number;
        quantity: number;
        subtotal: number;
      }> = [];

      for (const item of uniqueItems) {
        const variant = variantMap.get(item.variantId)!;
        const stock = await tx.outletStock.findUnique({
          where: {
            outletId_variantId: {
              outletId,
              variantId: variant.id,
            },
          },
        });

        const available = stock?.quantity ?? 0;
        if (available < item.quantity) {
          throw new Error(
            `Stok "${variant.product.name}" tidak mencukupi (tersedia: ${available}, diminta: ${item.quantity}).`
          );
        }

        const itemSubtotal = variant.sellingPrice * item.quantity;
        subtotal += itemSubtotal;

        const displayName =
          variant.name === "Default"
            ? variant.product.name
            : `${variant.product.name} (${variant.name})`;

        saleItemsData.push({
          tenantId: ctx.tenant.id,
          variantId: variant.id,
          productNameSnapshot: displayName,
          costPriceSnapshot: variant.costPrice,
          unitPrice: variant.sellingPrice,
          quantity: item.quantity,
          subtotal: itemSubtotal,
        });
      }

      const computedDiscount = Math.round((subtotal * parsed.data.discountPercent) / 100);
      const discountAmount = Math.min(Math.max(0, computedDiscount), subtotal);
      const totalAmount = Math.max(0, subtotal - discountAmount);

      const paidAmount =
        parsed.data.paymentMethod === "CASH" ? parsed.data.paidAmount : totalAmount;

      if (paidAmount < totalAmount) {
        throw new Error("Jumlah pembayaran kurang dari total tagihan.");
      }

      const changeAmount =
        parsed.data.paymentMethod === "CASH" ? paidAmount - totalAmount : 0;

      const dateCode = getJakartaDateCode();
      const randSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
      const invoiceNumber = `INV-${dateCode}-${randSuffix}`;

      const createdSale = await tx.sale.create({
        data: {
          tenantId: ctx.tenant.id,
          outletId,
          shiftId: shift.id,
          cashierMemberId: ctx.activeMembership.id,
          invoiceNumber,
          subtotal,
          discountAmount,
          taxAmount: 0,
          totalAmount,
          paymentMethod: parsed.data.paymentMethod,
          paidAmount,
          changeAmount,
          status: "COMPLETED",
          items: {
            create: saleItemsData,
          },
        },
        include: {
          items: true,
        },
      });

      for (const item of uniqueItems) {
        const decremented = await tx.outletStock.updateMany({
          where: {
            outletId,
            variantId: item.variantId,
            quantity: { gte: item.quantity },
          },
          data: {
            quantity: { decrement: item.quantity },
          },
        });

        if (decremented.count === 0) {
          const variant = variantMap.get(item.variantId)!;
          throw new Error(
            `Stok "${variant.product.name}" tidak mencukupi karena transaksi bersamaan.`
          );
        }

        await tx.stockMovement.create({
          data: {
            tenantId: ctx.tenant.id,
            outletId,
            variantId: item.variantId,
            type: "SALE",
            quantityDelta: -item.quantity,
            referenceId: createdSale.id,
            notes: `Penjualan ${invoiceNumber}`,
            createdById: ctx.activeMembership.id,
          },
        });
      }

      return createdSale;
    });

    revalidatePath("/app/pos");
    revalidatePath("/app/inventory");
    revalidatePath("/app/dashboard");

    return {
      success: true,
      sale: {
        id: sale.id,
        invoiceNumber: sale.invoiceNumber,
        subtotal: sale.subtotal,
        discountAmount: sale.discountAmount,
        totalAmount: sale.totalAmount,
        paymentMethod: sale.paymentMethod,
        paidAmount: sale.paidAmount,
        changeAmount: sale.changeAmount,
        createdAt: sale.createdAt.toISOString(),
        items: sale.items.map((i) => ({
          id: i.id,
          productNameSnapshot: i.productNameSnapshot,
          unitPrice: i.unitPrice,
          quantity: i.quantity,
          subtotal: i.subtotal,
        })),
      },
    };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Gagal memproses transaksi.",
    };
  }
}

export async function voidSaleAction(input: z.infer<typeof voidSaleSchema>) {
  const ctx = await requirePermission("pos.void_sale");
  const parsed = voidSaleSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data void tidak valid." };
  }

  try {
    const accessibleOutletIds = ctx.accessibleOutlets.map((o) => o.id);
    await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findFirst({
        where: {
          id: parsed.data.saleId,
          tenantId: ctx.tenant.id,
          outletId: { in: accessibleOutletIds },
        },
        include: { items: true },
      });

      if (!sale) {
        throw new Error("Transaksi tidak ditemukan.");
      }

      if (sale.status === "VOID") {
        throw new Error("Transaksi ini sudah pernah di-void.");
      }

      await tx.sale.update({
        where: { id: sale.id },
        data: {
          status: "VOID",
          voidReason: parsed.data.voidReason,
        },
      });

      for (const item of sale.items) {
        await tx.outletStock.upsert({
          where: {
            outletId_variantId: {
              outletId: sale.outletId,
              variantId: item.variantId,
            },
          },
          update: {
            quantity: { increment: item.quantity },
          },
          create: {
            tenantId: ctx.tenant.id,
            outletId: sale.outletId,
            variantId: item.variantId,
            quantity: item.quantity,
          },
        });

        await tx.stockMovement.create({
          data: {
            tenantId: ctx.tenant.id,
            outletId: sale.outletId,
            variantId: item.variantId,
            type: "VOID",
            quantityDelta: item.quantity,
            referenceId: sale.id,
            notes: `Void transaksi ${sale.invoiceNumber}: ${parsed.data.voidReason}`,
            createdById: ctx.activeMembership.id,
          },
        });
      }
    });

    revalidatePath("/app/pos");
    revalidatePath("/app/inventory");
    revalidatePath("/app/dashboard");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Gagal melakukan void transaksi.",
    };
  }
}
