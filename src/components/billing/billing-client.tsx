"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ImagePlus, QrCode, ShieldAlert, Upload, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatJakartaDate, formatJakartaDateTime } from "@/lib/utils";
import { submitSubscriptionPaymentAction } from "@/app/app/settings/billing/actions";

interface PlanItem {
  id: string;
  code: string;
  name: string;
  priceMonthly: number;
  maxOutlets: number;
  maxProducts: number;
  maxUsers: number;
}

interface PaymentHistoryItem {
  id: string;
  planName: string;
  amount: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  notes: string | null;
  signedProofUrl: string | null;
  createdAt: string;
}

interface BillingClientProps {
  currentPlanId: string;
  currentPlanName: string;
  subscriptionStatus: string;
  subscriptionEndsAt: string | null;
  trialEndsAt: string | null;
  isSuperadmin: boolean;
  qrisOptions: Array<{ label: string; src: string }>;
  plans: PlanItem[];
  payments: PaymentHistoryItem[];
  quotas: {
    outlets: { current: number; max: number };
    products: { current: number; max: number };
    users: { current: number; max: number };
  };
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function QuotaProgressCard({
  label,
  current,
  max,
}: {
  label: string;
  current: number;
  max: number;
}) {
  const isUnlimited = max <= 0;
  const pct = isUnlimited ? 15 : Math.min(100, Math.round((current / max) * 100));
  const barColor = isUnlimited
    ? "bg-emerald-600"
    : pct >= 100
    ? "bg-red-600"
    : pct >= 80
    ? "bg-amber-500"
    : "bg-emerald-600";

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardDescription>{label}</CardDescription>
          {!isUnlimited && (
            <span className="text-xs font-medium tabular-nums text-muted-foreground">
              {pct}%
            </span>
          )}
        </div>
        <CardTitle className="text-xl tabular-nums">
          {current} / {isUnlimited ? "∞" : max}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div
          role="progressbar"
          aria-label={label}
          aria-valuenow={isUnlimited ? current : pct}
          aria-valuemin={0}
          aria-valuemax={isUnlimited ? undefined : 100}
          className="h-2 w-full overflow-hidden rounded-full bg-zinc-100"
        >
          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
        </div>
      </CardContent>
    </Card>
  );
}

export function BillingClient({
  currentPlanId,
  currentPlanName,
  subscriptionStatus,
  subscriptionEndsAt,
  trialEndsAt,
  isSuperadmin,
  qrisOptions,
  plans,
  payments,
  quotas,
}: BillingClientProps) {
  const router = useRouter();
  const upgradablePlans = plans.filter((p) => p.priceMonthly > 0 && p.id !== currentPlanId);
  const hasPendingPayment = payments.some((p) => p.status === "PENDING");
  const [selectedPlanId, setSelectedPlanId] = useState(upgradablePlans[0]?.id ?? "");
  const [selectedQrisIdx, setSelectedQrisIdx] = useState(0);
  const [qrisImageError, setQrisImageError] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [state, formAction, pending] = useActionState(
    submitSubscriptionPaymentAction,
    null
  );

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (state?.success) {
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setSelectedFileName(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      router.refresh();
    }
  }, [state?.success, router]);

  const selectedPlan = upgradablePlans.find((p) => p.id === selectedPlanId);
  const activeQris = qrisOptions[selectedQrisIdx] ?? qrisOptions[0] ?? null;

  function handleSelectPlanForUpgrade(planId: string) {
    setSelectedPlanId(planId);
    const el = document.getElementById("upgrade-payment-form");
    if (el) {
      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
      setSelectedFileName(file.name);
    } else {
      setPreviewUrl(null);
      setSelectedFileName(null);
    }
  }

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSelectedFileName(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Paket Langganan &amp; Billing
          </h1>
          <p className="text-sm text-muted-foreground">
            Paket aktif:{" "}
            <span className="font-semibold text-zinc-900">{currentPlanName}</span> (
            {subscriptionStatus})
            {subscriptionEndsAt &&
              ` • Berlaku s/d ${formatJakartaDate(subscriptionEndsAt)}`}
            {!subscriptionEndsAt &&
              trialEndsAt &&
              ` • Trial s/d ${formatJakartaDate(trialEndsAt)}`}
          </p>
        </div>

        {isSuperadmin && (
          <Link
            href="/app/admin/subscriptions"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ShieldAlert className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Panel Approval Superadmin
          </Link>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <QuotaProgressCard
          label="Penggunaan Cabang"
          current={quotas.outlets.current}
          max={quotas.outlets.max}
        />
        <QuotaProgressCard
          label="Penggunaan Produk"
          current={quotas.products.current}
          max={quotas.products.max}
        />
        <QuotaProgressCard
          label="Penggunaan Karyawan"
          current={quotas.users.current}
          max={quotas.users.max}
        />
      </div>

      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
        {plans.map((p) => {
          const isCurrent = p.id === currentPlanId;
          const isPaid = p.priceMonthly > 0;
          return (
            <Card
              key={p.id}
              className={`flex h-full flex-col justify-between ${
                isCurrent ? "border-emerald-500 ring-1 ring-emerald-500" : ""
              }`}
            >
              <div>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{p.name}</CardTitle>
                    {isCurrent && <Badge variant="success">Aktif</Badge>}
                  </div>
                  <CardDescription className="text-lg font-bold tabular-nums text-zinc-900">
                    {p.priceMonthly === 0 ? "Gratis" : `${formatRupiah(p.priceMonthly)}/bln`}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-1.5 text-xs text-muted-foreground">
                  <p className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    Maks. {p.maxOutlets === 0 ? "Unlimited" : p.maxOutlets} Cabang
                  </p>
                  <p className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    Maks. {p.maxProducts === 0 ? "Unlimited" : p.maxProducts} Produk
                  </p>
                  <p className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    Maks. {p.maxUsers === 0 ? "Unlimited" : p.maxUsers} Karyawan
                  </p>
                </CardContent>
              </div>
              {isPaid && !isCurrent && (
                <div className="px-6 pb-6 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => handleSelectPlanForUpgrade(p.id)}
                  >
                    Pilih Paket
                  </Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Card id="upgrade-payment-form" className="scroll-mt-20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <QrCode className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Upgrade Paket via QRIS Manual
          </CardTitle>
          <CardDescription>
            Scan QRIS di bawah sesuai nominal paket, lalu unggah bukti transfer Anda.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-zinc-50 p-6 text-center">
            {qrisOptions.length > 1 && (
              <div className="mb-4 flex flex-wrap justify-center gap-2">
                {qrisOptions.map((opt, idx) => (
                  <Button
                    key={opt.src}
                    type="button"
                    size="sm"
                    variant={selectedQrisIdx === idx ? "default" : "outline"}
                    onClick={() => {
                      setSelectedQrisIdx(idx);
                      setQrisImageError(false);
                    }}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            )}

            {activeQris && !qrisImageError ? (
              <img
                src={activeQris.src}
                alt={activeQris.label}
                width={256}
                height={256}
                onError={() => setQrisImageError(true)}
                className="max-h-64 w-auto rounded-md border border-border bg-white p-2"
              />
            ) : (
              <div className="max-w-xs space-y-2 text-xs text-muted-foreground">
                <QrCode className="mx-auto h-12 w-12 text-zinc-400" aria-hidden="true" />
                <p className="font-medium text-zinc-700">
                  QRIS pembayaran sedang disiapkan admin
                </p>
                <p>
                  Hubungi admin untuk informasi transfer atau konfirmasi pembayaran manual.
                </p>
              </div>
            )}

            {selectedPlan && (
              <p className="mt-3 text-sm font-semibold tabular-nums text-zinc-900">
                Nominal Transfer: {formatRupiah(selectedPlan.priceMonthly)}
              </p>
            )}
          </div>

          <form action={formAction} className="space-y-4">
            {state?.error && (
              <div
                role="alert"
                aria-live="polite"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {state.error}
              </div>
            )}
            {state?.success && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
              >
                {state.success}
              </div>
            )}

            {hasPendingPayment && (
              <div
                role="status"
                className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
              >
                Anda memiliki pengajuan pembayaran yang masih berstatus PENDING. Tunggu verifikasi
                Superadmin sebelum mengirim pengajuan baru.
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="targetPlanId">Pilih Paket Upgrade</Label>
              <select
                id="targetPlanId"
                name="targetPlanId"
                value={selectedPlanId}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                disabled={upgradablePlans.length === 0 || hasPendingPayment}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                required
              >
                {upgradablePlans.length === 0 ? (
                  <option value="">Anda sudah berada di paket tertinggi</option>
                ) : (
                  upgradablePlans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatRupiah(p.priceMonthly)}/bln
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proofFile">Bukti Transfer QRIS (JPG/PNG/WebP, maks. 5MB)</Label>
              <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50/70 p-4">
                <input
                  ref={fileInputRef}
                  id="proofFile"
                  name="proofFile"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                  required
                />
                {previewUrl ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={previewUrl}
                      alt="Preview bukti transfer"
                      width={72}
                      height={72}
                      className="h-18 w-18 rounded-md border border-border object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-zinc-900">
                        {selectedFileName}
                      </p>
                      <p className="text-[11px] text-emerald-700">Siap diunggah</p>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Hapus gambar bukti transfer"
                      onClick={clearFile}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                ) : (
                  <label
                    htmlFor="proofFile"
                    className="flex cursor-pointer flex-col items-center gap-1.5 py-2 text-center text-xs text-muted-foreground hover:text-zinc-900"
                  >
                    <ImagePlus className="h-6 w-6 text-zinc-400" aria-hidden="true" />
                    <span className="font-medium text-zinc-700">
                      Klik untuk pilih gambar bukti transfer
                    </span>
                    <span>PNG, JPG, atau WebP maksimal 5MB</span>
                  </label>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Catatan (Opsional)</Label>
              <Input
                id="notes"
                name="notes"
                placeholder="Nama pengirim / jam transfer"
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={pending || upgradablePlans.length === 0 || hasPendingPayment}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {pending ? "Mengunggah Bukti…" : "Kirim Bukti Pembayaran"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Riwayat Pengajuan Upgrade</h2>
        <div className="overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-zinc-50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Paket</th>
                <th className="px-4 py-3 text-right">Nominal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Catatan</th>
                <th className="px-4 py-3 text-right">Bukti</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    Belum ada pengajuan pembayaran langganan.
                  </td>
                </tr>
              ) : (
                payments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatJakartaDateTime(pay.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-medium">{pay.planName}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatRupiah(pay.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          pay.status === "APPROVED"
                            ? "success"
                            : pay.status === "PENDING"
                            ? "warning"
                            : "secondary"
                        }
                      >
                        {pay.status}
                      </Badge>
                    </td>
                    <td className="max-w-[200px] break-words px-4 py-3 text-xs text-muted-foreground">
                      {pay.notes || "-"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {pay.signedProofUrl ? (
                        <a
                          href={pay.signedProofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-medium text-emerald-700 hover:underline"
                        >
                          Lihat Bukti
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
