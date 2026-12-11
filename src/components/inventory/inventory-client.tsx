"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArrowDownUp, ClipboardList, PackagePlus, Plus, Search, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FeedbackBanner } from "@/components/ui/feedback-banner";
import {
  adjustStockAction,
  archiveProductAction,
  createCategoryAction,
  createProductAction,
  submitStockOpnameAction,
} from "@/app/app/inventory/actions";

export interface InventoryVariantItem {
  id: string;
  productId: string;
  productName: string;
  variantName: string;
  categoryId: string | null;
  categoryName: string | null;
  unit: string;
  sku: string | null;
  barcode: string | null;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  minStockAlert: number;
}

export interface StockMovementItem {
  id: string;
  productName: string;
  variantName: string;
  type: string;
  quantityDelta: number;
  notes: string | null;
  createdByName: string;
  createdAt: string;
}

interface InventoryClientProps {
  outletName: string;
  canManage: boolean;
  canOpname: boolean;
  quota: { current: number; max: number; planName: string };
  categories: Array<{ id: string; name: string }>;
  variants: InventoryVariantItem[];
  movements: StockMovementItem[];
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function InventoryClient({
  outletName,
  canManage,
  canOpname,
  quota,
  categories,
  variants,
  movements,
}: InventoryClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"products" | "opname" | "movements">("products");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [archiveConfirmId, setArchiveConfirmId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Quick Category Form
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  // Add Product Form
  const [showProductForm, setShowProductForm] = useState(false);
  const [prodName, setProdName] = useState("");
  const [prodCategoryId, setProdCategoryId] = useState("");
  const [prodUnit, setProdUnit] = useState("pcs");
  const [hasVariants, setHasVariants] = useState(false);
  const [variantRows, setVariantRows] = useState([
    { name: "Default", sku: "", barcode: "", costPrice: "0", sellingPrice: "0", initialStock: "0", minStockAlert: "5" },
  ]);

  // Stock Adjustment Modal/Panel
  const [adjustTarget, setAdjustTarget] = useState<InventoryVariantItem | null>(null);
  const [adjustType, setAdjustType] = useState<"IN" | "OUT" | "ADJUSTMENT">("IN");
  const [adjustQty, setAdjustQty] = useState("1");
  const [adjustNotes, setAdjustNotes] = useState("");

  // Opname inputs
  const [opnameValues, setOpnameValues] = useState<Record<string, string>>({});

  const filteredVariants = variants.filter((v) => {
    const matchesCat = selectedCategory === "ALL" || v.categoryId === selectedCategory;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      v.productName.toLowerCase().includes(q) ||
      v.variantName.toLowerCase().includes(q) ||
      (v.sku?.toLowerCase().includes(q) ?? false) ||
      (v.barcode?.toLowerCase().includes(q) ?? false);
    return matchesCat && matchesSearch;
  });

  function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createCategoryAction(newCategoryName);
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setNewCategoryName("");
      setShowCategoryForm(false);
      setFeedback({ type: "success", text: "Kategori berhasil ditambahkan." });
      router.refresh();
    });
  }

  function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createProductAction({
        name: prodName,
        categoryId: prodCategoryId || undefined,
        unit: prodUnit || "pcs",
        hasVariants,
        variants: variantRows.map((row) => ({
          name: hasVariants ? row.name : "Default",
          sku: row.sku || undefined,
          barcode: row.barcode || undefined,
          costPrice: Number(row.costPrice) || 0,
          sellingPrice: Number(row.sellingPrice) || 0,
          initialStock: Number(row.initialStock) || 0,
          minStockAlert: Number(row.minStockAlert) || 5,
        })),
      });

      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }

      setProdName("");
      setProdCategoryId("");
      setProdUnit("pcs");
      setHasVariants(false);
      setVariantRows([
        { name: "Default", sku: "", barcode: "", costPrice: "0", sellingPrice: "0", initialStock: "0", minStockAlert: "5" },
      ]);
      setShowProductForm(false);
      setFeedback({ type: "success", text: "Produk berhasil ditambahkan ke cabang aktif." });
      router.refresh();
    });
  }

  function handleAdjustStock(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setFeedback(null);

    startTransition(async () => {
      const res = await adjustStockAction({
        variantId: adjustTarget.id,
        type: adjustType,
        quantity: Number(adjustQty) || 1,
        notes: adjustNotes || undefined,
      });

      if ("error" in res && res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }

      setAdjustTarget(null);
      setAdjustQty("1");
      setAdjustNotes("");
      setFeedback({ type: "success", text: "Mutasi stok berhasil disimpan." });
      router.refresh();
    });
  }

  function handleOpnameSave(variant: InventoryVariantItem) {
    const raw = opnameValues[variant.id];
    if (raw === undefined || raw === "") return;
    setFeedback(null);

    startTransition(async () => {
      const res = await submitStockOpnameAction({
        variantId: variant.id,
        actualQuantity: Number(raw),
      });

      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }

      setOpnameValues((prev) => {
        const next = { ...prev };
        delete next[variant.id];
        return next;
      });
      setFeedback({ type: "success", text: `Stok opname ${variant.productName} tersimpan.` });
      router.refresh();
    });
  }

  function handleArchive(productId: string, name: string) {
    setFeedback(null);
    startTransition(async () => {
      await archiveProductAction(productId);
      setFeedback({ type: "success", text: `Produk "${name}" diarsipkan.` });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Stok &amp; Produk
          </h1>
          <p className="text-sm text-muted-foreground">
            Cabang aktif: <span className="font-medium text-zinc-900">{outletName}</span> &middot; Kuota produk:{" "}
            {quota.current}/{quota.max === 0 ? "∞" : quota.max} ({quota.planName})
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowCategoryForm((v) => !v)}
            >
              <Tag className="h-4 w-4" />
              Kategori
            </Button>
            <Button size="sm" onClick={() => setShowProductForm((v) => !v)}>
              <PackagePlus className="h-4 w-4" />
              Tambah Produk
            </Button>
          </div>
        )}
      </div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {showCategoryForm && canManage && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Tambah Kategori Baru</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateCategory} className="flex gap-2">
              <Input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Contoh: Minuman, Sembako, Elektronik"
                required
              />
              <Button type="submit" disabled={isPending}>
                Simpan
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {showProductForm && canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tambah Produk Baru</CardTitle>
            <CardDescription>
              Stok awal akan langsung tercatat di cabang {outletName}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="prodName">Nama Produk</Label>
                  <Input
                    id="prodName"
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="Contoh: Kopi Susu Gula Aren"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prodCat">Kategori</Label>
                  <select
                    id="prodCat"
                    value={prodCategoryId}
                    onChange={(e) => setProdCategoryId(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">Tanpa Kategori</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prodUnit">Satuan</Label>
                  <Input
                    id="prodUnit"
                    value={prodUnit}
                    onChange={(e) => setProdUnit(e.target.value)}
                    placeholder="pcs / kg / dus"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="hasVariants"
                  type="checkbox"
                  checked={hasVariants}
                  onChange={(e) => setHasVariants(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300"
                />
                <Label htmlFor="hasVariants">Produk memiliki banyak varian (ukuran/rasa/warna)</Label>
              </div>

              <div className="space-y-3">
                {variantRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid gap-3 rounded-md border border-border bg-zinc-50 p-3 sm:grid-cols-6"
                  >
                    {hasVariants && (
                      <div className="space-y-1">
                        <Label className="text-xs">Nama Varian</Label>
                        <Input
                          value={row.name}
                          onChange={(e) => {
                            const copy = [...variantRows];
                            copy[idx].name = e.target.value;
                            setVariantRows(copy);
                          }}
                          placeholder="Merah / L"
                          required
                        />
                      </div>
                    )}
                    <div className="space-y-1">
                      <Label className="text-xs">SKU</Label>
                      <Input
                        value={row.sku}
                        onChange={(e) => {
                          const copy = [...variantRows];
                          copy[idx].sku = e.target.value;
                          setVariantRows(copy);
                        }}
                        placeholder="SKU-001"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Barcode</Label>
                      <Input
                        value={row.barcode}
                        onChange={(e) => {
                          const copy = [...variantRows];
                          copy[idx].barcode = e.target.value;
                          setVariantRows(copy);
                        }}
                        placeholder="899..."
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">HPP / Modal (Rp)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={row.costPrice}
                        onChange={(e) => {
                          const copy = [...variantRows];
                          copy[idx].costPrice = e.target.value;
                          setVariantRows(copy);
                        }}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Harga Jual (Rp)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={row.sellingPrice}
                        onChange={(e) => {
                          const copy = [...variantRows];
                          copy[idx].sellingPrice = e.target.value;
                          setVariantRows(copy);
                        }}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Stok Awal</Label>
                      <Input
                        type="number"
                        min={0}
                        value={row.initialStock}
                        onChange={(e) => {
                          const copy = [...variantRows];
                          copy[idx].initialStock = e.target.value;
                          setVariantRows(copy);
                        }}
                        required
                      />
                    </div>
                  </div>
                ))}

                {hasVariants && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setVariantRows((prev) => [
                        ...prev,
                        { name: "", sku: "", barcode: "", costPrice: "0", sellingPrice: "0", initialStock: "0", minStockAlert: "5" },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Baris Varian
                  </Button>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowProductForm(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Menyimpan..." : "Simpan Produk"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {adjustTarget && canManage && (
        <Card className="border-emerald-300">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Mutasi Stok: {adjustTarget.productName} ({adjustTarget.variantName})
            </CardTitle>
            <CardDescription>
              Stok saat ini di {outletName}: {adjustTarget.quantity} {adjustTarget.unit}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdjustStock} className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1">
                  <Label htmlFor="adjustType" className="text-xs">Tipe Mutasi</Label>
                  <select
                    id="adjustType"
                    value={adjustType}
                    onChange={(e) => setAdjustType(e.target.value as "IN" | "OUT" | "ADJUSTMENT")}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="IN">Stok Masuk (+)</option>
                    <option value="OUT">Stok Keluar (-)</option>
                    <option value="ADJUSTMENT">Penyesuaian (+)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="adjustQty" className="text-xs">Jumlah</Label>
                  <Input
                    id="adjustQty"
                    type="number"
                    min={1}
                    value={adjustQty}
                    onChange={(e) => setAdjustQty(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="adjustNotes" className="text-xs">Catatan</Label>
                  <Input
                    id="adjustNotes"
                    value={adjustNotes}
                    onChange={(e) => setAdjustNotes(e.target.value)}
                    placeholder="Restock supplier / barang rusak"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={isPending}>
                    {isPending ? "Menyimpan…" : "Simpan"}
                  </Button>
                <Button type="button" variant="ghost" onClick={() => setAdjustTarget(null)}>
                  Batal
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex gap-2">
          <Button
            variant={activeTab === "products" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("products")}
          >
            Daftar Produk ({variants.length})
          </Button>
          {canOpname && (
            <Button
              variant={activeTab === "opname" ? "default" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("opname")}
            >
              <ClipboardList className="h-4 w-4" />
              Stok Opname
            </Button>
          )}
          <Button
            variant={activeTab === "movements" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("movements")}
          >
            <ArrowDownUp className="h-4 w-4" />
            Riwayat Mutasi
          </Button>
        </div>

        {activeTab !== "movements" && (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:flex-initial">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama / SKU / barcode…"
                className="w-full pl-8 sm:w-56"
              />
            </div>
            <select
              aria-label="Filter kategori produk"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-auto"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {activeTab === "products" && (
        <div className="overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-zinc-50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">SKU / Barcode</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3 text-right">HPP</th>
                <th className="px-4 py-3 text-right">Harga Jual</th>
                <th className="px-4 py-3 text-right">Stok</th>
                {canManage && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredVariants.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 7 : 6} className="px-4 py-8 text-center text-muted-foreground">
                    Belum ada produk. Klik &quot;Tambah Produk&quot; untuk memulai.
                  </td>
                </tr>
              ) : (
                filteredVariants.map((v) => (
                  <tr key={v.id} className="hover:bg-zinc-50/60">
                    <td className="px-4 py-3">
                      <p className="font-medium text-zinc-900">{v.productName}</p>
                      {v.variantName !== "Default" && (
                        <p className="text-xs text-muted-foreground">{v.variantName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      <div>{v.sku || "-"}</div>
                      <div>{v.barcode || ""}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{v.categoryName ?? "Umum"}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {formatRupiah(v.costPrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">
                      {formatRupiah(v.sellingPrice)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Badge variant={v.quantity <= v.minStockAlert ? "warning" : "success"}>
                        {v.quantity} {v.unit}
                      </Badge>
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setAdjustTarget(v)}
                          >
                            Mutasi
                          </Button>
                          {archiveConfirmId === v.productId ? (
                            <div className="flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="destructive"
                                disabled={isPending}
                                onClick={() => {
                                  setArchiveConfirmId(null);
                                  handleArchive(v.productId, v.productName);
                                }}
                              >
                                Ya, Arsipkan
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setArchiveConfirmId(null)}
                              >
                                Batal
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Arsipkan produk"
                              aria-label={`Arsipkan produk ${v.productName}`}
                              onClick={() => setArchiveConfirmId(v.productId)}
                            >
                              <Archive className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === "opname" && canOpname && (
        <div className="overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-zinc-50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3 text-right">Stok Sistem</th>
                <th className="px-4 py-3 text-right">Stok Fisik</th>
                <th className="px-4 py-3 text-right">Selisih</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredVariants.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    Tidak ada produk yang sesuai untuk stok opname.
                  </td>
                </tr>
              ) : (
                filteredVariants.map((v) => {
                const raw = opnameValues[v.id];
                const physical = raw !== undefined && raw !== "" ? Number(raw) : null;
                const diff = physical !== null ? physical - v.quantity : null;
                return (
                  <tr key={v.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{v.productName}</p>
                      {v.variantName !== "Default" && (
                        <p className="text-xs text-muted-foreground">{v.variantName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {v.quantity} {v.unit}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Input
                        type="number"
                        min={0}
                        aria-label={`Stok fisik ${v.productName}`}
                        className="ml-auto w-24 text-right tabular-nums"
                        placeholder={String(v.quantity)}
                        value={raw ?? ""}
                        onChange={(e) =>
                          setOpnameValues((prev) => ({ ...prev, [v.id]: e.target.value }))
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-right font-medium">
                      {diff === null ? "-" : diff > 0 ? `+${diff}` : diff}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        disabled={physical === null || isPending}
                        onClick={() => handleOpnameSave(v)}
                      >
                        Simpan
                      </Button>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === "movements" && (
        <div className="overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-zinc-50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Tipe</th>
                <th className="px-4 py-3 text-right">Perubahan</th>
                <th className="px-4 py-3">Catatan</th>
                <th className="px-4 py-3">Oleh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    Belum ada riwayat mutasi stok di cabang ini.
                  </td>
                </tr>
              ) : (
                movements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(m.createdAt).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium">{m.productName}</span>
                      {m.variantName !== "Default" && (
                        <span className="ml-1 text-xs text-muted-foreground">
                          ({m.variantName})
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{m.type}</Badge>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-semibold ${
                        m.quantityDelta >= 0 ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {m.notes || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs">{m.createdByName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
