"use client";

import { useState } from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ReceiptData {
  invoiceNumber: string;
  tenantName: string;
  outletName: string;
  outletAddress?: string | null;
  cashierName: string;
  createdAt: string;
  paymentMethod: string;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  changeAmount: number;
  items: Array<{
    id: string;
    productNameSnapshot: string;
    unitPrice: number;
    quantity: number;
    subtotal: number;
  }>;
}

function formatRp(n: number) {
  return new Intl.NumberFormat("id-ID").format(n);
}

export function ThermalReceiptModal({
  receipt,
  onClose,
}: {
  receipt: ReceiptData;
  onClose: () => void;
}) {
  const [paperSize, setPaperSize] = useState<"58mm" | "80mm">("58mm");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Preview Struk Pembayaran"
      className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/50 p-4"
    >
      <div className="flex max-h-[90vh] flex-col gap-4 rounded-lg bg-white p-5 shadow-lg">
        <div className="no-print flex items-center justify-between gap-4 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">Preview Struk</span>
            <select
              aria-label="Ukuran kertas struk"
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value as "58mm" | "80mm")}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs text-zinc-900"
            >
              <option value="58mm">Thermal 58mm</option>
              <option value="80mm">Thermal 80mm</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Cetak
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Tutup preview struk"
              onClick={onClose}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="overflow-y-auto">
          <div
            className="printable-receipt mx-auto border border-dashed border-zinc-300 bg-white p-3 font-mono text-[11px] leading-tight text-black"
            style={{ width: paperSize === "58mm" ? "58mm" : "80mm" }}
          >
            <div className="text-center">
              <p className="text-xs font-bold uppercase">{receipt.tenantName}</p>
              <p className="font-medium">{receipt.outletName}</p>
              {receipt.outletAddress && <p className="text-[10px]">{receipt.outletAddress}</p>}
            </div>

            <div className="my-2 border-t border-dashed border-black" />

            <div className="space-y-0.5 text-[10px]">
              <div className="flex justify-between">
                <span>No:</span>
                <span>{receipt.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Tgl:</span>
                <span>{new Date(receipt.createdAt).toLocaleString("id-ID")}</span>
              </div>
              <div className="flex justify-between">
                <span>Kasir:</span>
                <span>{receipt.cashierName}</span>
              </div>
            </div>

            <div className="my-2 border-t border-dashed border-black" />

            <div className="space-y-1.5">
              {receipt.items.map((item) => (
                <div key={item.id}>
                  <p className="font-medium">{item.productNameSnapshot}</p>
                  <div className="flex justify-between text-[10px]">
                    <span>
                      {item.quantity} x {formatRp(item.unitPrice)}
                    </span>
                    <span>{formatRp(item.subtotal)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="my-2 border-t border-dashed border-black" />

            <div className="space-y-0.5 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>Rp {formatRp(receipt.subtotal)}</span>
              </div>
              {receipt.discountAmount > 0 && (
                <div className="flex justify-between">
                  <span>Diskon</span>
                  <span>-Rp {formatRp(receipt.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold">
                <span>TOTAL</span>
                <span>Rp {formatRp(receipt.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-[10px]">
                <span>Bayar ({receipt.paymentMethod})</span>
                <span>Rp {formatRp(receipt.paidAmount)}</span>
              </div>
              {receipt.changeAmount > 0 && (
                <div className="flex justify-between text-[10px]">
                  <span>Kembali</span>
                  <span>Rp {formatRp(receipt.changeAmount)}</span>
                </div>
              )}
            </div>

            <div className="my-2 border-t border-dashed border-black" />

            <p className="text-center text-[10px]">
              Terima kasih atas kunjungan Anda!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
