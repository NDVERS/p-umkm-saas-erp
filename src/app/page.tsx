import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ClipboardCheck,
  Package,
  Printer,
  ShieldCheck,
  ShoppingCart,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { BackToTop } from "@/components/ui/back-to-top";

const PRICING_TIERS = [
  {
    name: "Starter",
    price: "Gratis",
    period: "Gratis selamanya",
    description: "Untuk toko rintisan dengan 1 cabang operasional.",
    highlighted: false,
    features: [
      "Maksimal 1 Cabang",
      "Maksimal 50 Produk",
      "Maksimal 3 Karyawan",
      "Kasir POS, Shift & Struk 58mm/80mm",
      "Export Laporan PDF & Excel",
    ],
    cta: "Mulai Gratis",
  },
  {
    name: "Growth",
    price: "Rp 99.000",
    period: "/ bulan",
    description: "Untuk UMKM berkembang yang mulai membuka cabang baru.",
    highlighted: true,
    features: [
      "Maksimal 3 Cabang",
      "Maksimal 500 Produk",
      "Maksimal 15 Karyawan",
      "Stok Opname & Riwayat Mutasi Lengkap",
      "Validasi Absensi GPS Geofence",
    ],
    cta: "Coba Paket Growth",
  },
  {
    name: "Business",
    price: "Rp 249.000",
    period: "/ bulan",
    description: "Untuk jaringan toko multi-cabang dengan katalog besar.",
    highlighted: false,
    features: [
      "Maksimal 10 Cabang",
      "Produk Unlimited",
      "Maksimal 50 Karyawan",
      "Kontrol RBAC Owner, Manager, Kasir, Gudang",
      "Dukungan Prioritas",
    ],
    cta: "Pilih Paket Business",
  },
];

const FAQS = [
  {
    q: "Bagaimana cara kerja masa trial 14 hari?",
    a: "Setiap toko baru otomatis mendapatkan akses Trial 14 hari tanpa perlu kartu kredit. Anda bisa langsung mencoba kasir POS, stok multi-cabang, absensi, dan export laporan. Setelahnya Anda tetap bisa menggunakan paket Starter Gratis atau upgrade ke Growth/Business.",
  },
  {
    q: "Apakah bisa cetak struk ke printer thermal Bluetooth/USB 58mm dan 80mm?",
    a: "Bisa. KasirKu ERP menyediakan tampilan struk khusus dengan pilihan lebar kertas 58mm dan 80mm yang langsung kompatibel dengan dialog cetak browser ke printer thermal.",
  },
  {
    q: "Bagaimana cara karyawan melakukan absensi?",
    a: "Tersedia dua mode: karyawan dapat Clock-In/Out dari HP masing-masing dengan validasi jarak GPS (Geofence) ke koordinat cabang, atau langsung memasukkan 4–6 digit PIN di terminal Kiosk Kasir.",
  },
  {
    q: "Apakah data antar toko dan antar cabang aman terpisah?",
    a: "Ya. Setiap toko (tenant) memiliki isolasi data ketat di database, dan akses kasir maupun staff gudang dapat dibatasi hanya untuk cabang tertentu oleh Owner.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-emerald-700 focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Lewati ke konten utama
      </a>

      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            translate="no"
            className="rounded-sm text-base font-bold tracking-tight text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <span className="text-emerald-700">KasirKu</span> ERP
          </Link>

          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-6 text-sm font-medium text-zinc-600 md:flex"
          >
            <a
              href="#alur-kerja"
              className="rounded-sm transition-colors hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              Alur Kerja
            </a>
            <a
              href="#harga"
              className="rounded-sm transition-colors hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              Harga
            </a>
            <a
              href="#faq"
              className="rounded-sm transition-colors hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Masuk
            </Link>
            <Link href="/register" className={buttonVariants({ size: "sm" })}>
              Daftar Gratis
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Split Hero Section */}
        <section className="border-b border-zinc-200 bg-zinc-50/60">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-22">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700">
                <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
                ERP Mini Multi-Cabang untuk UMKM Indonesia
              </div>
              <h1 className="text-balance text-3xl font-bold tracking-tight text-zinc-950 sm:text-5xl sm:leading-[1.12]">
                Stok, kasir POS, dan absensi karyawan dalam satu sistem.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-zinc-600">
                Kelola operasional banyak cabang tanpa spreadsheet terpisah. Pantau omzet harian,
                hitung laba kotor berdasarkan HPP, cetak struk thermal 58mm/80mm, dan rekap
                kehadiran tim secara real-time.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/register" className={buttonVariants({ size: "lg" })}>
                  Mulai Trial 14 Hari
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className={buttonVariants({ variant: "outline", size: "lg" })}
                >
                  Masuk ke Workspace
                </Link>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-zinc-600">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Isolasi data per toko
                </span>
                <span className="flex items-center gap-1.5">
                  <Printer className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Struk thermal 58mm &amp; 80mm
                </span>
                <span className="flex items-center gap-1.5">
                  <ClipboardCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Absensi GPS &amp; Kiosk PIN
                </span>
              </div>
            </div>

            {/* UI Preview Mockup Dashboard KasirKu ERP */}
            <div className="lg:col-span-6">
              <div
                aria-label="Preview tampilan dashboard KasirKu ERP"
                className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm"
              >
                {/* Mock Window Bar */}
                <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-900 px-4 py-2.5 text-xs text-zinc-300">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">Toko Berkah Jaya</span>
                    <span className="text-zinc-500">/</span>
                    <span>Cabang Utama</span>
                  </div>
                  <span className="rounded bg-emerald-600/20 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                    Shift Kasir Aktif
                  </span>
                </div>

                {/* Mock KPI Row */}
                <div className="grid grid-cols-1 gap-3 border-b border-zinc-200 bg-zinc-50 p-4 sm:grid-cols-3">
                  <div className="rounded-lg border border-zinc-200 bg-white p-3">
                    <p className="text-[11px] text-zinc-500">Omzet Hari Ini</p>
                    <p className="mt-1 text-base font-bold tabular-nums text-zinc-950">
                      Rp 4.850.000
                    </p>
                    <p className="mt-0.5 text-[11px] text-emerald-700">+18% vs kemarin</p>
                  </div>
                  <div className="rounded-lg border border-zinc-200 bg-white p-3">
                    <p className="text-[11px] text-zinc-500">Transaksi POS</p>
                    <p className="mt-1 text-base font-bold tabular-nums text-zinc-950">
                      42 Struk
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">QRIS &amp; Tunai</p>
                  </div>
                  <div className="rounded-lg border border-zinc-200 bg-white p-3">
                    <p className="text-[11px] text-zinc-500">Stok Menipis</p>
                    <p className="mt-1 text-base font-bold tabular-nums text-amber-700">
                      3 SKU
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">Perlu restock</p>
                  </div>
                </div>

                {/* Mock POS & Stock Split */}
                <div className="grid gap-4 p-4 sm:grid-cols-2">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-zinc-900">
                      <span className="flex items-center gap-1.5">
                        <ShoppingCart className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        Transaksi Terakhir
                      </span>
                      <span className="text-[11px] font-normal text-zinc-500">Live</span>
                    </div>
                    <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 text-xs">
                      <div className="flex items-center justify-between px-3 py-2">
                        <div>
                          <p className="font-medium text-zinc-900">INV-20261207-A1B2</p>
                          <p className="text-[11px] text-zinc-500">QRIS • 3 item</p>
                        </div>
                        <span className="font-semibold tabular-nums text-zinc-900">
                          Rp 126.000
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-3 py-2">
                        <div>
                          <p className="font-medium text-zinc-900">INV-20261207-C3D4</p>
                          <p className="text-[11px] text-zinc-500">Tunai • 2 item</p>
                        </div>
                        <span className="font-semibold tabular-nums text-zinc-900">
                          Rp 74.000
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-zinc-900">
                      <span className="flex items-center gap-1.5">
                        <Package className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        Status Stok Cabang
                      </span>
                      <span className="text-[11px] font-normal text-zinc-500">Cabang Utama</span>
                    </div>
                    <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 text-xs">
                      <div className="flex items-center justify-between gap-2 px-3 py-2">
                        <span className="min-w-0 truncate font-medium text-zinc-900">
                          Kopi Susu Aren 250ml
                        </span>
                        <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-emerald-700">
                          48 pcs
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 px-3 py-2">
                        <span className="min-w-0 truncate font-medium text-zinc-900">
                          Gula Aren Cair 1L
                        </span>
                        <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-amber-700">
                          4 btl
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Workflow Section */}
        <section id="alur-kerja" className="scroll-mt-20 border-b border-zinc-200 py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-balance text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
                Mulai operasional toko dalam 3 langkah
              </h2>
              <p className="text-sm text-zinc-600 sm:text-base">
                Tanpa instalasi server rumit. Cukup daftar, atur katalog, dan kasir siap melayani
                transaksi.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="rounded-lg border border-zinc-200 bg-white p-6">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-zinc-900 text-xs font-bold text-white">
                  1
                </span>
                <h3 className="mt-4 text-base font-semibold text-zinc-950">
                  Daftar &amp; buat toko
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                  Buat akun, isi nama bisnis dan cabang pertama Anda. Workspace terisolasi langsung
                  aktif dengan Trial 14 hari.
                </p>
              </div>

              <div className="rounded-lg border border-zinc-200 bg-white p-6">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-zinc-900 text-xs font-bold text-white">
                  2
                </span>
                <h3 className="mt-4 text-base font-semibold text-zinc-950">
                  Atur produk &amp; pegawai
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                  Input produk, varian, HPP, dan stok awal cabang. Undang kasir atau staff gudang
                  serta tentukan PIN absensi.
                </p>
              </div>

              <div className="rounded-lg border border-zinc-200 bg-white p-6">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-emerald-700 text-xs font-bold text-white">
                  3
                </span>
                <h3 className="mt-4 text-base font-semibold text-zinc-950">
                  Jualan &amp; pantau laporan
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                  Buka shift kasir, cetak struk thermal, rekap absensi otomatis, dan unduh laporan
                  PDF/Excel kapan saja.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Section (Always 3 Columns on md+ with uniform height & bottom CTA) */}
        <section
          id="harga"
          className="scroll-mt-20 border-b border-zinc-200 bg-zinc-50/60 py-16 lg:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-balance text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
                Paket harga transparan sesuai skala bisnis
              </h2>
              <p className="text-sm text-zinc-600 sm:text-base">
                Semua akun baru mendapat Trial 14 hari. Mulai gratis dari 1 cabang, lalu upgrade
                via QRIS saat bisnis Anda berkembang.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
              {PRICING_TIERS.map((tier) => (
                <div
                  key={tier.name}
                  className={`flex h-full flex-col justify-between rounded-xl border bg-white p-6 ${
                    tier.highlighted
                      ? "border-emerald-600 ring-1 ring-emerald-600"
                      : "border-zinc-200"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-semibold text-zinc-950">{tier.name}</h3>
                      {tier.highlighted && (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          Populer
                        </span>
                      )}
                    </div>
                    <div className="mt-4 flex items-baseline gap-1.5">
                      <span className="text-3xl font-bold tracking-tight tabular-nums text-zinc-950">
                        {tier.price}
                      </span>
                      <span className="text-xs text-zinc-500">{tier.period}</span>
                    </div>
                    <p className="mt-2 text-sm text-zinc-600">{tier.description}</p>

                    <ul className="mt-6 space-y-2.5 border-t border-zinc-100 pt-5 text-sm text-zinc-700">
                      {tier.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                            aria-hidden="true"
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8 pt-2">
                    <Link
                      href="/register"
                      className={buttonVariants({
                        variant: tier.highlighted ? "default" : "outline",
                        className: "w-full",
                      })}
                    >
                      {tier.cta}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ Section (Balanced 2-column grid on desktop) */}
        <section id="faq" className="scroll-mt-20 py-16 lg:py-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-4">
              <h2 className="text-balance text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
                Pertanyaan yang sering diajukan
              </h2>
              <p className="text-sm leading-relaxed text-zinc-600">
                Informasi singkat mengenai masa trial, dukungan printer thermal, absensi karyawan,
                dan keamanan data toko Anda.
              </p>
              <div className="pt-2">
                <Link
                  href="/register"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Coba Gratis Sekarang
                </Link>
              </div>
            </div>

            <div className="lg:col-span-8">
              <div className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
                {FAQS.map((item) => (
                  <details key={item.q} className="group p-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md text-sm font-semibold text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2">
                      <span>{item.q}</span>
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-zinc-600">{item.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 bg-zinc-50 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-zinc-500 sm:flex-row sm:px-6">
          <p>
            <span translate="no" className="font-semibold text-zinc-900">
              KasirKu ERP
            </span>{" "}
            &copy; 2026 — Platform ERP Mini untuk UMKM Indonesia.
          </p>
          <div className="flex items-center gap-5">
            <a
              href="#alur-kerja"
              className="rounded-sm transition-colors hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              Alur Kerja
            </a>
            <a
              href="#harga"
              className="rounded-sm transition-colors hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              Harga
            </a>
            <Link
              href="/login"
              className="rounded-sm transition-colors hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className="rounded-sm transition-colors hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              Daftar
            </Link>
          </div>
        </div>
      </footer>

      <BackToTop />
    </div>
  );
}
