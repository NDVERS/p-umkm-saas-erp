import Link from "next/link";
import { ClipboardCheck, Printer, ShieldCheck } from "lucide-react";

interface AuthShellProps {
  title: string;
  description: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-white lg:grid lg:grid-cols-12">
      {/* Left Brand Panel (Dark zinc-900; compact top bar on mobile) */}
      <aside className="bg-zinc-900 px-5 py-3.5 text-zinc-100 lg:col-span-5 lg:flex lg:flex-col lg:justify-between lg:px-10 lg:py-12">
        <div className="flex items-center justify-between lg:block">
          <Link
            href="/"
            translate="no"
            className="text-base font-bold tracking-tight text-white"
          >
            <span className="text-emerald-400">KasirKu</span> ERP
          </Link>
          <span className="text-xs text-zinc-400 lg:hidden">ERP Mini UMKM</span>
        </div>

        <div className="my-8 hidden space-y-8 lg:block">
          <div className="space-y-3">
            <h2 className="text-2xl font-bold leading-snug tracking-tight text-white">
              Kendalikan stok, kasir, dan absensi tim dalam satu workspace.
            </h2>
            <p className="text-sm leading-relaxed text-zinc-400">
              Dirancang khusus untuk operasional toko retail dan UMKM multi-cabang di Indonesia.
            </p>
          </div>

          <ul className="space-y-4 text-sm text-zinc-300">
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>
                <strong className="font-medium text-white">Isolasi data per toko</strong> — stok,
                kasir, dan laporan terpisah aman per tenant &amp; cabang.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Printer className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>
                <strong className="font-medium text-white">Cetak struk 58mm / 80mm</strong> — siap
                pakai untuk printer thermal dengan perhitungan HPP otomatis.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>
                <strong className="font-medium text-white">Absensi dual-mode</strong> — Clock-In
                via GPS Geofence di HP atau Kiosk PIN di mesin kasir.
              </span>
            </li>
          </ul>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
            <p className="text-xs font-semibold text-zinc-200">Alur mulai cepat</p>
            <ol className="mt-2 space-y-1.5 text-xs text-zinc-400">
              <li>1. Buat akun &amp; isi nama toko serta cabang pertama</li>
              <li>2. Input produk, harga jual, dan akun karyawan</li>
              <li>3. Buka shift kasir dan pantau laporan PDF/Excel</li>
            </ol>
          </div>
        </div>

        <p className="hidden text-xs text-zinc-500 lg:block">
          &copy; 2026 KasirKu ERP. Trial gratis 14 hari tanpa kartu kredit.
        </p>
      </aside>

      {/* Right Form Panel */}
      <main className="flex flex-1 flex-col items-center justify-start px-4 pt-6 pb-10 sm:px-8 lg:col-span-7 lg:justify-center lg:py-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="space-y-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              &larr; Kembali ke Beranda
            </Link>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950">{title}</h1>
            <p className="text-sm text-zinc-600">{description}</p>
          </div>

          {children}

          <div className="border-t border-zinc-100 pt-4 text-center text-xs text-zinc-600">
            {footer}
          </div>
        </div>
      </main>
    </div>
  );
}
