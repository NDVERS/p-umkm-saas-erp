"use client";

import { useState, useTransition } from "react";
import { Check, ExternalLink, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { reviewSubscriptionPaymentAction } from "@/app/app/admin/subscriptions/actions";

export interface SuperadminPaymentItem {
  id: string;
  tenantName: string;
  tenantSlug: string;
  targetPlanName: string;
  amount: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  notes: string | null;
  signedProofUrl: string | null;
  createdAt: string;
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function SuperadminPaymentsClient({
  payments,
}: {
  payments: SuperadminPaymentItem[];
}) {
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleReview(paymentId: string, decision: "APPROVED" | "REJECTED") {
    setFeedback(null);
    startTransition(async () => {
      const res = await reviewSubscriptionPaymentAction({ paymentId, decision });
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setFeedback({
        type: "success",
        text:
          decision === "APPROVED"
            ? "Pembayaran disetujui dan paket tenant telah diaktifkan selama 30 hari."
            : "Pengajuan pembayaran ditolak.",
      });
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Superadmin: Approval Pembayaran QRIS
        </h1>
        <p className="text-sm text-muted-foreground">
          Verifikasi bukti transfer manual dari tenant sebelum mengaktifkan paket langganan.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-md border px-4 py-2.5 text-sm ${
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-zinc-50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Tanggal</th>
              <th className="px-4 py-3">Tenant / Toko</th>
              <th className="px-4 py-3">Paket Tujuan</th>
              <th className="px-4 py-3 text-right">Nominal</th>
              <th className="px-4 py-3">Bukti</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {payments.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                  Belum ada pengajuan pembayaran.
                </td>
              </tr>
            ) : (
              payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {new Date(p.createdAt).toLocaleString("id-ID")}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{p.tenantName}</p>
                    <p className="text-xs text-muted-foreground">{p.tenantSlug}</p>
                  </td>
                  <td className="px-4 py-3 font-medium">{p.targetPlanName}</td>
                  <td className="px-4 py-3 text-right font-semibold">
                    {formatRupiah(p.amount)}
                  </td>
                  <td className="px-4 py-3">
                    {p.signedProofUrl ? (
                      <a
                        href={p.signedProofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                      >
                        Lihat Bukti
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        p.status === "APPROVED"
                          ? "success"
                          : p.status === "PENDING"
                          ? "warning"
                          : "secondary"
                      }
                    >
                      {p.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {p.status === "PENDING" ? (
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleReview(p.id, "APPROVED")}
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={isPending}
                          onClick={() => handleReview(p.id, "REJECTED")}
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Selesai</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
