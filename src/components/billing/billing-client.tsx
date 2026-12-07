"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CheckCircle2, QrCode, ShieldAlert, Upload } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  qrisImagePath: string | null;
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

export function BillingClient({
  currentPlanId,
  currentPlanName,
  subscriptionStatus,
  subscriptionEndsAt,
  trialEndsAt,
  isSuperadmin,
  qrisImagePath,
  plans,
  payments,
  quotas,
}: BillingClientProps) {
  const paidPlans = plans.filter((p) => p.priceMonthly > 0);
  const [selectedPlanId, setSelectedPlanId] = useState(paidPlans[0]?.id ?? "");
  const [state, formAction, pending] = useActionState(
    submitSubscriptionPaymentAction,
    null
  );

  const selectedPlan = paidPlans.find((p) => p.id === selectedPlanId);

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
              ` • Berlaku s/d ${new Date(subscriptionEndsAt).toLocaleDateString("id-ID")}`}
            {!subscriptionEndsAt &&
              trialEndsAt &&
              ` • Trial s/d ${new Date(trialEndsAt).toLocaleDateString("id-ID")}`}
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
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Penggunaan Cabang</CardDescription>
            <CardTitle className="text-xl">
              {quotas.outlets.current} / {quotas.outlets.max === 0 ? "∞" : quotas.outlets.max}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Penggunaan Produk</CardDescription>
            <CardTitle className="text-xl">
              {quotas.products.current} /{" "}
              {quotas.products.max === 0 ? "∞" : quotas.products.max}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Penggunaan Karyawan</CardDescription>
            <CardTitle className="text-xl">
              {quotas.users.current} / {quotas.users.max === 0 ? "∞" : quotas.users.max}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => {
          const isCurrent = p.id === currentPlanId;
          return (
            <Card
              key={p.id}
              className={isCurrent ? "border-emerald-500 ring-1 ring-emerald-500" : ""}
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{p.name}</CardTitle>
                  {isCurrent && <Badge variant="success">Aktif</Badge>}
                </div>
                <CardDescription className="text-lg font-bold text-zinc-900">
                  {p.priceMonthly === 0 ? "Gratis" : `${formatRupiah(p.priceMonthly)}/bln`}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs text-muted-foreground">
                <p className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  Maks. {p.maxOutlets === 0 ? "Unlimited" : p.maxOutlets} Cabang
                </p>
                <p className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  Maks. {p.maxProducts === 0 ? "Unlimited" : p.maxProducts} Produk
                </p>
                <p className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  Maks. {p.maxUsers === 0 ? "Unlimited" : p.maxUsers} Karyawan
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <QrCode className="h-4 w-4 text-emerald-700" />
            Upgrade Paket via QRIS Manual
          </CardTitle>
          <CardDescription>
            Scan QRIS di bawah sesuai nominal paket, lalu unggah bukti transfer Anda.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-zinc-50 p-6 text-center">
            {qrisImagePath ? (
              <img
                src={qrisImagePath}
                alt="QRIS Pembayaran KasirKu ERP"
                width={256}
                height={256}
                className="max-h-64 w-auto rounded-md border border-border bg-white p-2"
              />
            ) : (
              <div className="space-y-2 text-xs text-muted-foreground">
                <QrCode className="mx-auto h-12 w-12 text-zinc-400" />
                <p className="font-medium text-zinc-700">Gambar QRIS belum tersedia</p>
                <p>
                  Letakkan file gambar QRIS statis di{" "}
                  <code className="rounded bg-zinc-200 px-1 py-0.5">
                    public/qris/qris-dana.png
                  </code>{" "}
                  atau{" "}
                  <code className="rounded bg-zinc-200 px-1 py-0.5">
                    public/qris/qris-gopay.png
                  </code>
                  .
                </p>
              </div>
            )}
            {selectedPlan && (
              <p className="mt-3 text-sm font-semibold text-zinc-900">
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

            <div className="space-y-1.5">
              <Label htmlFor="targetPlanId">Pilih Paket Upgrade</Label>
              <select
                id="targetPlanId"
                name="targetPlanId"
                value={selectedPlanId}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                required
              >
                {paidPlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatRupiah(p.priceMonthly)}/bln
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proofFile">Bukti Transfer QRIS (JPG/PNG/WebP, maks. 5MB)</Label>
              <Input
                id="proofFile"
                name="proofFile"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Catatan (Opsional)</Label>
              <Input
                id="notes"
                name="notes"
                placeholder="Nama pengirim / jam transfer"
              />
            </div>

            <Button type="submit" className="w-full" disabled={pending}>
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
                      {new Date(pay.createdAt).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3 font-medium">{pay.planName}</td>
                    <td className="px-4 py-3 text-right font-semibold">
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
                    <td className="px-4 py-3 text-xs text-muted-foreground">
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
