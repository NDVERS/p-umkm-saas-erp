import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/db/prisma";
import { getTenantContext } from "@/lib/auth/tenant-context";
import { hasPermission } from "@/lib/rbac/permissions";
import { renderReportPdfBuffer } from "@/lib/reports/pdf-document";

export async function GET(request: Request) {
  const ctx = await getTenantContext();
  if (!hasPermission(ctx.role, "report.export")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const outlet = ctx.activeOutlet;
  if (!outlet) {
    return NextResponse.json({ error: "Cabang aktif tidak ditemukan." }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const type = (searchParams.get("type") ?? "sales") as "sales" | "stock" | "attendance";
  const format = (searchParams.get("format") ?? "xlsx") as "xlsx" | "pdf";
  const wibFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
  const now = new Date();
  const fromStr =
    searchParams.get("from") ??
    wibFormatter.format(new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000));
  const toStr = searchParams.get("to") ?? wibFormatter.format(now);

  const fromDate = new Date(`${fromStr}T00:00:00+07:00`);
  const toDate = new Date(`${toStr}T23:59:59.999+07:00`);
  const canViewProfit = hasPermission(ctx.role, "report.view_profit_hpp");

  let title = "";
  let headers: string[] = [];
  let rows: Array<Array<string | number>> = [];

  if (type === "sales") {
    title = `Laporan Penjualan (${fromStr} s/d ${toStr})`;
    const sales = await prisma.sale.findMany({
      where: {
        tenantId: ctx.tenant.id,
        outletId: outlet.id,
        status: "COMPLETED",
        createdAt: { gte: fromDate, lte: toDate },
      },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });

    headers = canViewProfit
      ? ["Invoice", "Tanggal", "Metode", "Omzet", "HPP", "Laba Kotor"]
      : ["Invoice", "Tanggal", "Metode", "Total"];

    rows = sales.map((s) => {
      const hpp = s.items.reduce(
        (sum, item) => sum + item.costPriceSnapshot * item.quantity,
        0
      );
      const profit = s.totalAmount - hpp;
      const dateStr = s.createdAt.toISOString().slice(0, 16).replace("T", " ");
      return canViewProfit
        ? [s.invoiceNumber, dateStr, s.paymentMethod, s.totalAmount, hpp, profit]
        : [s.invoiceNumber, dateStr, s.paymentMethod, s.totalAmount];
    });
  } else if (type === "stock") {
    title = `Laporan Posisi Stok (${outlet.name})`;
    const stocks = await prisma.outletStock.findMany({
      where: {
        tenantId: ctx.tenant.id,
        outletId: outlet.id,
        variant: { product: { isActive: true } },
      },
      include: {
        variant: {
          include: { product: true },
        },
      },
      orderBy: { variant: { product: { name: "asc" } } },
    });

    headers = ["Produk", "Varian", "SKU", "Stok", "HPP/Unit", "Nilai Stok"];
    rows = stocks.map((st) => [
      st.variant.product.name,
      st.variant.name,
      st.variant.sku ?? "-",
      st.quantity,
      st.variant.costPrice,
      st.quantity * st.variant.costPrice,
    ]);
  } else {
    title = `Laporan Absensi (${fromStr} s/d ${toStr})`;
    const logs = await prisma.attendanceLog.findMany({
      where: {
        tenantId: ctx.tenant.id,
        outletId: outlet.id,
        date: { gte: fromStr, lte: toStr },
      },
      include: {
        member: { include: { user: true } },
      },
      orderBy: [{ date: "desc" }, { clockInAt: "desc" }],
    });

    headers = ["Tanggal", "Karyawan", "Role", "Mode", "Masuk", "Pulang", "Status"];
    rows = logs.map((l) => [
      l.date,
      l.member.user.fullName,
      l.member.role,
      l.clockInMode,
      l.clockInAt.toISOString().slice(11, 16),
      l.clockOutAt ? l.clockOutAt.toISOString().slice(11, 16) : "-",
      l.status,
    ]);
  }

  const filenameBase = `laporan-${type}-${outlet.name.toLowerCase().replace(/\s+/g, "-")}`;

  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Laporan");
    sheet.addRow([`${ctx.tenant.name} — ${outlet.name}`]);
    sheet.addRow([title]);
    sheet.addRow([]);
    const headerRow = sheet.addRow(headers);
    headerRow.font = { bold: true };
    for (const r of rows) {
      sheet.addRow(r);
    }

    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filenameBase}.xlsx"`,
      },
    });
  }

  const pdfBuffer = await renderReportPdfBuffer({
    tenantName: ctx.tenant.name,
    outletName: outlet.name,
    title,
    headers,
    rows,
  });

  return new NextResponse(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filenameBase}.pdf"`,
    },
  });
}
