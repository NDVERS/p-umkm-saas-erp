"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Ban,
  CreditCard,
  History,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FeedbackBanner } from "@/components/ui/feedback-banner";
import {
  checkoutSaleAction,
  closeShiftAction,
  openShiftAction,
  voidSaleAction,
} from "@/app/app/pos/actions";
import {
  ThermalReceiptModal,
  type ReceiptData,
} from "@/components/pos/thermal-receipt";

export interface PosProductItem {
  variantId: string;
  productName: string;
  variantName: string;
  categoryId: string | null;
  sku: string | null;
  barcode: string | null;
  sellingPrice: number;
  stock: number;
  unit: string;
}

export interface PosSaleRecord {
  id: string;
  invoiceNumber: string;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: string;
  paidAmount: number;
  changeAmount: number;
  status: "COMPLETED" | "VOID";
  voidReason: string | null;
  cashierName: string;
  createdAt: string;
  items: Array<{
    id: string;
    productNameSnapshot: string;
    unitPrice: number;
    quantity: number;
    subtotal: number;
  }>;
}

interface PosClientProps {
  tenantName: string;
  outletName: string;
  outletAddress: string | null;
  cashierName: string;
  canVoid: boolean;
  activeShift: {
    id: string;
    openingCash: number;
    openedAt: string;
    cashSalesTotal: number;
  } | null;
  lastClosedShift: {
    cashierName: string;
    closedAt: string;
    expectedCash: number;
    actualCash: number;
  } | null;
  categories: Array<{ id: string; name: string }>;
  products: PosProductItem[];
  recentSales: PosSaleRecord[];
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function PosClient({
  tenantName,
  outletName,
  outletAddress,
  cashierName,
  canVoid,
  activeShift,
  lastClosedShift,
  categories,
  products,
  recentSales,
}: PosClientProps) {
  const [activeTab, setActiveTab] = useState<"cashier" | "history">("cashier");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [cart, setCart] = useState<Array<PosProductItem & { qty: number }>>([]);
  const [discountInput, setDiscountInput] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "QRIS" | "TRANSFER" | "DEBIT">("CASH");
  const [paidInput, setPaidInput] = useState("");
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Shift forms
  const [openingCashInput, setOpeningCashInput] = useState("0");
  const [showCloseShift, setShowCloseShift] = useState(false);
  const [actualCashInput, setActualCashInput] = useState("");
  const [closeNotes, setCloseNotes] = useState("");

  // Receipt modal
  const [receiptModal, setReceiptModal] = useState<ReceiptData | null>(null);

  // Void modal
  const [voidTarget, setVoidTarget] = useState<PosSaleRecord | null>(null);
  const [voidReason, setVoidReason] = useState("");

  const filteredProducts = products.filter((p) => {
    const matchesCat = selectedCategory === "ALL" || p.categoryId === selectedCategory;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.productName.toLowerCase().includes(q) ||
      p.variantName.toLowerCase().includes(q) ||
      (p.sku?.toLowerCase().includes(q) ?? false) ||
      (p.barcode?.toLowerCase().includes(q) ?? false);
    return matchesCat && matchesSearch;
  });

  function addToCart(item: PosProductItem) {
    setFeedback(null);
    if (item.stock <= 0) {
      setFeedback({ type: "error", text: `Stok "${item.productName}" sedang kosong.` });
      return;
    }

    setCart((prev) => {
      const existing = prev.find((c) => c.variantId === item.variantId);
      if (existing) {
        if (existing.qty >= item.stock) {
          setFeedback({ type: "error", text: `Maksimal stok "${item.productName}" adalah ${item.stock}.` });
          return prev;
        }
        return prev.map((c) =>
          c.variantId === item.variantId ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [...prev, { ...item, qty: 1 }];
    });
  }

  function updateQty(variantId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.variantId !== variantId) return c;
          const nextQty = Math.min(c.stock, c.qty + delta);
          return nextQty <= 0 ? null : { ...c, qty: nextQty };
        })
        .filter((c): c is PosProductItem & { qty: number } => c !== null)
    );
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exactMatch = products.find(
      (p) => p.barcode?.toLowerCase() === q || p.sku?.toLowerCase() === q
    );
    if (exactMatch) {
      e.preventDefault();
      addToCart(exactMatch);
      setSearch("");
    }
  }

  const subtotal = cart.reduce((acc, item) => acc + item.sellingPrice * item.qty, 0);
  const discount = Math.min(Math.max(0, Number(discountInput) || 0), subtotal);
  const totalAmount = Math.max(0, subtotal - discount);
  const paidAmount = paymentMethod === "CASH" ? Number(paidInput) || 0 : totalAmount;
  const changeAmount = paymentMethod === "CASH" ? Math.max(0, paidAmount - totalAmount) : 0;

  function handleOpenShift(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await openShiftAction(Number(openingCashInput) || 0);
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setFeedback({ type: "success", text: "Shift kasir berhasil dibuka." });
    });
  }

  function handleCloseShift(e: React.FormEvent) {
    e.preventDefault();
    if (!activeShift) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await closeShiftAction({
        shiftId: activeShift.id,
        actualCash: Number(actualCashInput) || 0,
        notes: closeNotes || undefined,
      });
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setShowCloseShift(false);
      setActualCashInput("");
      setCloseNotes("");
      setFeedback({
        type: "success",
        text: `Shift ditutup. Ekspektasi kas: ${formatRupiah(res.expectedCash ?? 0)}.`,
      });
    });
  }

  function handleCheckout() {
    if (!activeShift || cart.length === 0) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await checkoutSaleAction({
        shiftId: activeShift.id,
        paymentMethod,
        discountAmount: discount,
        paidAmount,
        items: cart.map((c) => ({ variantId: c.variantId, quantity: c.qty })),
      });

      if (res.error || !res.sale) {
        setFeedback({ type: "error", text: res.error ?? "Gagal memproses transaksi." });
        return;
      }

      setCart([]);
      setDiscountInput("0");
      setPaidInput("");
      setReceiptModal({
        ...res.sale,
        tenantName,
        outletName,
        outletAddress,
        cashierName,
      });
      setFeedback({
        type: "success",
        text: `Transaksi ${res.sale.invoiceNumber} berhasil disimpan.`,
      });
    });
  }

  function handleVoidSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!voidTarget) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await voidSaleAction({
        saleId: voidTarget.id,
        voidReason,
      });
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setVoidTarget(null);
      setVoidReason("");
      setFeedback({
        type: "success",
        text: `Transaksi ${voidTarget.invoiceNumber} di-void & stok dikembalikan.`,
      });
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Kasir / POS</h1>
          <p className="text-sm text-muted-foreground">
            Cabang: <span className="font-medium text-zinc-900">{outletName}</span> &middot; Kasir:{" "}
            {cashierName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={activeTab === "cashier" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab("cashier")}
          >
            <ShoppingCart className="h-4 w-4" />
            Layar Kasir
          </Button>
          <Button
            variant={activeTab === "history" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab("history")}
          >
            <History className="h-4 w-4" />
            Riwayat Transaksi
          </Button>
          {activeShift && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowCloseShift((v) => !v)}
            >
              Tutup Shift
            </Button>
          )}
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {showCloseShift && activeShift && (
        <Card className="border-amber-300">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Tutup Shift Kasir</CardTitle>
            <CardDescription>
              Modal awal: {formatRupiah(activeShift.openingCash)} + Penjualan Tunai:{" "}
              {formatRupiah(activeShift.cashSalesTotal)} = Ekspektasi Kas:{" "}
              <span className="font-semibold text-zinc-900">
                {formatRupiah(activeShift.openingCash + activeShift.cashSalesTotal)}
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCloseShift} className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">Uang Fisik di Laci (Rp)</Label>
                <Input
                  type="number"
                  min={0}
                  value={actualCashInput}
                  onChange={(e) => setActualCashInput(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Catatan Shift (Opsional)</Label>
                <Input
                  value={closeNotes}
                  onChange={(e) => setCloseNotes(e.target.value)}
                  placeholder="Selisih / keterangan"
                />
              </div>
              <div className="flex items-end gap-2">
                <Button type="submit" disabled={isPending}>
                  Konfirmasi Tutup Shift
                </Button>
                <Button type="button" variant="ghost" onClick={() => setShowCloseShift(false)}>
                  Batal
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {voidTarget && (
        <Card className="border-red-300">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-red-700">
              Void Transaksi {voidTarget.invoiceNumber}
            </CardTitle>
            <CardDescription>
              Stok semua item pada transaksi ini akan dikembalikan otomatis ke {outletName}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleVoidSubmit} className="flex flex-col gap-3 sm:flex-row">
              <Input
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Alasan pembatalan (mis. salah input barang / batal beli)"
                required
              />
              <div className="flex gap-2">
                <Button type="submit" variant="destructive" disabled={isPending}>
                  Proses Void
                </Button>
                <Button type="button" variant="ghost" onClick={() => setVoidTarget(null)}>
                  Batal
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === "cashier" && !activeShift && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-lg">Buka Shift Kasir</CardTitle>
              <CardDescription>
                Masukkan modal uang tunai awal di laci kasir untuk memulai transaksi di{" "}
                <span className="font-medium text-zinc-900">{outletName}</span>.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleOpenShift} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="openingCash">Modal Awal Laci (Rp)</Label>
                  <Input
                    id="openingCash"
                    type="number"
                    min={0}
                    className="h-11 text-base font-semibold tabular-nums"
                    value={openingCashInput}
                    onChange={(e) => setOpeningCashInput(e.target.value)}
                    required
                  />
                  <div className="flex flex-wrap gap-2 pt-1">
                    {[0, 100000, 200000, 500000].map((preset) => (
                      <Button
                        key={preset}
                        type="button"
                        size="sm"
                        variant={Number(openingCashInput) === preset ? "default" : "outline"}
                        onClick={() => setOpeningCashInput(String(preset))}
                      >
                        {formatRupiah(preset)}
                      </Button>
                    ))}
                  </div>
                </div>
                <Button type="submit" size="lg" className="w-full" disabled={isPending}>
                  {isPending ? "Membuka Shift…" : "Buka Shift Sekarang"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-base">Status Cabang &amp; Shift Terakhir</CardTitle>
              <CardDescription>
                Ringkasan kesiapan kasir sebelum memulai operasional.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="space-y-2 rounded-lg border border-border bg-zinc-50 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Cabang Aktif</span>
                  <span className="font-semibold text-zinc-900">{outletName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Kasir Bertugas</span>
                  <span className="font-semibold text-zinc-900">{cashierName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Katalog Produk</span>
                  <span className="font-semibold tabular-nums text-zinc-900">
                    {products.length} SKU siap jual
                  </span>
                </div>
              </div>

              {lastClosedShift ? (
                <div className="space-y-1.5 rounded-lg border border-border p-3.5 text-xs">
                  <p className="font-semibold text-zinc-900">Shift Terakhir Ditutup</p>
                  <p className="text-muted-foreground">
                    Oleh {lastClosedShift.cashierName} &middot;{" "}
                    {new Date(lastClosedShift.closedAt).toLocaleString("id-ID")}
                  </p>
                  <div className="flex justify-between pt-1">
                    <span className="text-muted-foreground">Ekspektasi Kas</span>
                    <span className="font-medium tabular-nums">
                      {formatRupiah(lastClosedShift.expectedCash)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Kas Aktual</span>
                    <span className="font-semibold tabular-nums text-emerald-700">
                      {formatRupiah(lastClosedShift.actualCash)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-border p-3.5 text-xs text-muted-foreground">
                  Belum ada riwayat shift tertutup di cabang ini.
                </p>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => setActiveTab("history")}
              >
                <History className="h-4 w-4" aria-hidden="true" />
                Lihat Riwayat Transaksi ({recentSales.length})
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "cashier" && activeShift && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Cari produk atau scan barcode lalu Enter..."
                  className="pl-8"
                />
              </div>
              <select
                aria-label="Filter kategori produk POS"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="ALL">Semua Kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-white p-8 text-center">
                <p className="text-sm font-medium text-zinc-900">
                  {products.length === 0
                    ? "Belum ada produk di cabang ini."
                    : "Produk tidak ditemukan."}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {products.length === 0
                    ? "Tambahkan produk terlebih dahulu di halaman Stok & Produk."
                    : "Coba ubah kata kunci pencarian atau pilih semua kategori."}
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  {products.length === 0 ? (
                    <Link
                      href="/app/inventory"
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Ke Stok &amp; Produk
                    </Link>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSearch("");
                        setSelectedCategory("ALL");
                      }}
                    >
                      Reset Pencarian
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {filteredProducts.map((p) => (
                  <button
                    key={p.variantId}
                    type="button"
                    onClick={() => addToCart(p)}
                    disabled={p.stock <= 0}
                    className="flex flex-col justify-between rounded-lg border border-border bg-white p-3.5 text-left transition-colors hover:border-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div>
                      <p className="font-medium text-zinc-900">{p.productName}</p>
                      {p.variantName !== "Default" && (
                        <p className="text-xs text-muted-foreground">{p.variantName}</p>
                      )}
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-sm font-bold tabular-nums text-emerald-700">
                        {formatRupiah(p.sellingPrice)}
                      </span>
                      <Badge variant={p.stock <= 5 ? "warning" : "secondary"}>
                        Stok {p.stock}
                      </Badge>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <Card className="flex flex-col lg:col-span-5">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="flex items-center justify-between text-base">
                <span>Keranjang Belanja</span>
                <Badge variant="outline">{cart.reduce((s, i) => s + i.qty, 0)} item</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between space-y-4 pt-4">
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {cart.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Belum ada produk di keranjang.
                  </p>
                ) : (
                  cart.map((item) => (
                    <div
                      key={item.variantId}
                      className="flex items-center justify-between gap-2 rounded-md border border-border p-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{item.productName}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatRupiah(item.sellingPrice)} x {item.qty}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          className="h-7 w-7"
                          aria-label={`Kurangi jumlah ${item.productName}`}
                          onClick={() => updateQty(item.variantId, -1)}
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </Button>
                        <span className="w-6 text-center text-xs font-semibold tabular-nums">{item.qty}</span>
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          className="h-7 w-7"
                          aria-label={`Tambah jumlah ${item.productName}`}
                          onClick={() => updateQty(item.variantId, 1)}
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-red-600"
                          aria-label={`Hapus ${item.productName} dari keranjang`}
                          onClick={() => updateQty(item.variantId, -item.qty)}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="pos-discount" className="text-xs">Diskon (Rp)</Label>
                    <Input
                      id="pos-discount"
                      type="number"
                      min={0}
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pos-payment" className="text-xs">Metode Bayar</Label>
                    <select
                      id="pos-payment"
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(e.target.value as "CASH" | "QRIS" | "TRANSFER" | "DEBIT")
                      }
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                    >
                      <option value="CASH">Tunai (Cash)</option>
                      <option value="QRIS">QRIS</option>
                      <option value="TRANSFER">Transfer Bank</option>
                      <option value="DEBIT">Kartu Debit</option>
                    </select>
                  </div>
                </div>

                {paymentMethod === "CASH" && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="pos-paid" className="text-xs">Uang Diterima (Rp)</Label>
                      <button
                        type="button"
                        onClick={() => setPaidInput(String(totalAmount))}
                        className="text-xs font-medium text-emerald-700 hover:underline"
                      >
                        Uang Pas
                      </button>
                    </div>
                    <Input
                      id="pos-paid"
                      type="number"
                      min={0}
                      value={paidInput}
                      onChange={(e) => setPaidInput(e.target.value)}
                      placeholder={String(totalAmount)}
                    />
                  </div>
                )}

                <div className="space-y-1 rounded-md bg-zinc-50 p-3 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span>{formatRupiah(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-zinc-900">
                    <span>Total Tagihan</span>
                    <span>{formatRupiah(totalAmount)}</span>
                  </div>
                  {paymentMethod === "CASH" && paidAmount >= totalAmount && totalAmount > 0 && (
                    <div className="flex justify-between text-xs font-semibold text-emerald-700">
                      <span>Kembalian</span>
                      <span>{formatRupiah(changeAmount)}</span>
                    </div>
                  )}
                </div>

                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  disabled={
                    isPending ||
                    cart.length === 0 ||
                    (paymentMethod === "CASH" && paidAmount < totalAmount)
                  }
                  onClick={handleCheckout}
                >
                  <CreditCard className="h-4 w-4" />
                  {isPending ? "Memproses..." : "Bayar & Cetak Struk"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "history" && (
        <div className="overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-zinc-50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Kasir</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {recentSales.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    Belum ada transaksi di cabang ini.
                  </td>
                </tr>
              ) : (
                recentSales.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">
                      {s.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(s.createdAt).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3 text-xs">{s.cashierName}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{s.paymentMethod}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatRupiah(s.totalAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={s.status === "COMPLETED" ? "success" : "warning"}>
                        {s.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setReceiptModal({
                              ...s,
                              tenantName,
                              outletName,
                              outletAddress,
                            })
                          }
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Struk
                        </Button>
                        {canVoid && s.status === "COMPLETED" && (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setVoidTarget(s)}
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Void
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {receiptModal && (
        <ThermalReceiptModal
          receipt={receiptModal}
          onClose={() => setReceiptModal(null)}
        />
      )}
    </div>
  );
}
