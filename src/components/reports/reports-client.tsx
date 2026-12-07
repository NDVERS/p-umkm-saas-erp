"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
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
          <div className="space-y-1">
            <Label className="text-xs">Dari Tanggal</Label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Sampai Tanggal</Label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Omzet (30 Hari Terakhir)</CardDescription>
            <CardTitle className="text-xl">{formatRupiah(summary.totalRevenue)}</CardTitle>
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
              <CardTitle className="text-xl text-emerald-700">
                {formatRupiah(summary.grossProfit)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Total Modal/HPP: {formatRupiah(summary.totalHpp)}
              </p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Nilai Aset Stok</CardDescription>
            <CardTitle className="text-xl">{formatRupiah(summary.stockValuation)}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Berdasarkan HPP saat ini</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Kehadiran (30 Hari)</CardDescription>
            <CardTitle className="text-xl">{summary.attendanceCount} Log</CardTitle>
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
            <CardContent className="flex gap-2">
              <a href={buildUrl("sales", "xlsx")} className="flex-1">
                <Button variant="outline" className="w-full" size="sm">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                  Excel (.xlsx)
                </Button>
              </a>
              <a href={buildUrl("sales", "pdf")} className="flex-1">
                <Button variant="outline" className="w-full" size="sm">
                  <FileText className="h-4 w-4 text-red-600" />
                  PDF (.pdf)
                </Button>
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
            <CardContent className="flex gap-2">
              <a href={buildUrl("stock", "xlsx")} className="flex-1">
                <Button variant="outline" className="w-full" size="sm">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                  Excel (.xlsx)
                </Button>
              </a>
              <a href={buildUrl("stock", "pdf")} className="flex-1">
                <Button variant="outline" className="w-full" size="sm">
                  <FileText className="h-4 w-4 text-red-600" />
                  PDF (.pdf)
                </Button>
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
            <CardContent className="flex gap-2">
              <a href={buildUrl("attendance", "xlsx")} className="flex-1">
                <Button variant="outline" className="w-full" size="sm">
                  <Download className="h-4 w-4 text-emerald-700" />
                  Excel (.xlsx)
                </Button>
              </a>
              <a href={buildUrl("attendance", "pdf")} className="flex-1">
                <Button variant="outline" className="w-full" size="sm">
                  <FileText className="h-4 w-4 text-red-600" />
                  PDF (.pdf)
                </Button>
              </a>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
