import Link from "next/link";
import { ArrowRight, BarChart3, ClipboardCheck, Package, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <span className="text-base font-bold tracking-tight text-emerald-700">
            KasirKu ERP
          </span>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Masuk
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm">Daftar Gratis</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="max-w-2xl space-y-6">
          <span className="inline-block rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            ERP Mini Multi-Cabang untuk UMKM Indonesia
          </span>
          <h1 className="text-4xl font-bold tracking-tight text-zinc-950 sm:text-5xl">
            Stok, Kasir POS, dan Absensi Karyawan dalam Satu Platform.
          </h1>
          <p className="text-base leading-relaxed text-zinc-600">
            Kelola banyak cabang toko dengan isolasi data yang aman, cetak struk thermal,
            pantau laba kotor (HPP), dan rekap absensi karyawan tanpa sistem yang rumit.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/register">
              <Button size="lg">
                Coba Gratis 14 Hari
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/login">
              <Button variant="outline" size="lg">
                Masuk ke Dashboard
              </Button>
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader>
              <ShoppingCart className="mb-2 h-5 w-5 text-emerald-700" />
              <CardTitle className="text-base">Kasir POS & Shift</CardTitle>
              <CardDescription>
                Scan barcode, kelola shift kasir, void aman, dan cetak struk 58mm/80mm.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <Package className="mb-2 h-5 w-5 text-emerald-700" />
              <CardTitle className="text-base">Stok Multi-Cabang</CardTitle>
              <CardDescription>
                Stok terpisah per outlet, mutasi keluar/masuk, stok opname, dan alert menipis.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <ClipboardCheck className="mb-2 h-5 w-5 text-emerald-700" />
              <CardTitle className="text-base">Absensi Dual-Mode</CardTitle>
              <CardDescription>
                Clock-in/out dari HP karyawan dengan GPS Geofence atau via Kiosk PIN di kasir.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <BarChart3 className="mb-2 h-5 w-5 text-emerald-700" />
              <CardTitle className="text-base">Laporan PDF & Excel</CardTitle>
              <CardDescription>
                Export laporan omzet, HPP/margin, stok, dan rekap absensi siap cetak.
              </CardDescription>
            </CardHeader>
            <CardContent />
          </Card>
        </div>
      </main>
    </div>
  );
}
