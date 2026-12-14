"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface ReportsClientProps {
  outletName: string;
  canViewProfit: boolean;
  canExport: boolean;
  summary: {
    totalRevenue: number;
    totalHpp: number;
    grossProfit: number;
    salesCount: number;
    stockValuation: number;
    attendanceCount: number;
  };
  defaultFrom: string;
  defaultTo: string;
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function ReportsClient({
  outletName,
  canViewProfit,
  canExport,
  summary,
  defaultFrom,
  defaultTo,
}: ReportsClientProps) {
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const invalidRange = Boolean(from && to && from > to);

  function buildUrl(type: "sales" | "stock" | "attendance", format: "xlsx" | "pdf") {
    const params = new URLSearchParams({ type, format, from, to });
    return `/api/reports/export?${params.toString()}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Laporan &amp; Export
          </h1>
          <p className="text-sm text-muted-foreground">
            Cabang aktif: <span className="font-medium text-zinc-900">{outletName}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="w-full space-y-1 sm:w-auto">
            <Label htmlFor="report-from" className="text-xs">Dari Tanggal</Label>
            <Input
              id="report-from"
              type="date"
              className="w-full sm:w-auto"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div className="w-full space-y-1 sm:w-auto">
            <Label htmlFor="report-to" className="text-xs">Sampai Tanggal</Label>
            <Input
              id="report-to"
              type="date"
              className="w-full sm:w-auto"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
        </div>
      </div>

      {invalidRange && (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          Rentang tanggal tidak valid: &quot;Dari Tanggal&quot; tidak boleh lebih besar dari &quot;Sampai Tanggal&quot;.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Omzet (30 Hari Terakhir)</CardDescription>
            <CardTitle className="text-xl tabular-nums">{formatRupiah(summary.totalRevenue)}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {summary.salesCount} transaksi selesai
            </p>
          </CardContent>
        </Card>

        {canViewProfit && (
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Laba Kotor (HPP)</CardDescription>
              <CardTitle className="text-xl tabular-nums text-emerald-700">
                {formatRupiah(summary.grossProfit)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs tabular-nums text-muted-foreground">
                Total Modal/HPP: {formatRupiah(summary.totalHpp)}
              </p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Nilai Aset Stok</CardDescription>
            <CardTitle className="text-xl tabular-nums">{formatRupiah(summary.stockValuation)}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Berdasarkan HPP saat ini</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Kehadiran (30 Hari)</CardDescription>
            <CardTitle className="text-xl tabular-nums">{summary.attendanceCount} Log</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Tercatat di {outletName}</p>
          </CardContent>
        </Card>
      </div>

      {canExport && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Laporan Penjualan &amp; Laba</CardTitle>
              <CardDescription>
                Rekap transaksi selesai, metode pembayaran, omzet, HPP, dan laba kotor.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <a
                href={invalidRange ? undefined : buildUrl("sales", "xlsx")}
                aria-disabled={invalidRange}
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: `min-w-[120px] flex-1 ${invalidRange ? "pointer-events-none opacity-50" : ""}`,
                })}
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                Excel (.xlsx)
              </a>
              <a
                href={invalidRange ? undefined : buildUrl("sales", "pdf")}
                aria-disabled={invalidRange}
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: `min-w-[120px] flex-1 ${invalidRange ? "pointer-events-none opacity-50" : ""}`,
                })}
              >
                <FileText className="h-4 w-4 text-red-600" aria-hidden="true" />
                PDF (.pdf)
              </a>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Laporan Posisi Stok</CardTitle>
              <CardDescription>
                Daftar seluruh SKU aktif beserta jumlah stok dan nilai aset di {outletName}.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <a
                href={buildUrl("stock", "xlsx")}
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: "min-w-[120px] flex-1",
                })}
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                Excel (.xlsx)
              </a>
              <a
                href={buildUrl("stock", "pdf")}
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: "min-w-[120px] flex-1",
                })}
              >
                <FileText className="h-4 w-4 text-red-600" aria-hidden="true" />
                PDF (.pdf)
              </a>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Laporan Rekap Absensi</CardTitle>
              <CardDescription>
                Data kehadiran karyawan (Mobile GPS &amp; Kiosk PIN) sesuai rentang tanggal.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <a
                href={invalidRange ? undefined : buildUrl("attendance", "xlsx")}
                aria-disabled={invalidRange}
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: `min-w-[120px] flex-1 ${invalidRange ? "pointer-events-none opacity-50" : ""}`,
                })}
              >
                <Download className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                Excel (.xlsx)
              </a>
              <a
                href={invalidRange ? undefined : buildUrl("attendance", "pdf")}
                aria-disabled={invalidRange}
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: `min-w-[120px] flex-1 ${invalidRange ? "pointer-events-none opacity-50" : ""}`,
                })}
              >
                <FileText className="h-4 w-4 text-red-600" aria-hidden="true" />
                PDF (.pdf)
              </a>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
