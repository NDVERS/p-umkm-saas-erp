"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Plus, Store, UserPlus, X } from "lucide-react";
import type { MemberRole } from "@prisma/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FeedbackBanner } from "@/components/ui/feedback-banner";
import {
  addTeamMemberAction,
  createOutletAction,
  toggleMemberActiveAction,
} from "@/app/app/team/actions";
import { getRoleLabel } from "@/lib/rbac/permissions";

interface TeamClientProps {
  currentMemberId: string;
  outletQuota: { current: number; max: number; planName: string };
  userQuota: { current: number; max: number; planName: string };
  outlets: Array<{
    id: string;
    name: string;
    address: string | null;
    phone: string | null;
    isActive: boolean;
  }>;
  members: Array<{
    id: string;
    fullName: string;
    email: string;
    role: MemberRole;
    isActive: boolean;
    outletNames: string[];
  }>;
}

export function TeamClient({
  currentMemberId,
  outletQuota,
  userQuota,
  outlets,
  members,
}: TeamClientProps) {
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [confirmToggleId, setConfirmToggleId] = useState<string | null>(null);
  const [activeForm, setActiveForm] = useState<"none" | "outlet" | "member">("none");
  const [isPending, startTransition] = useTransition();

  // New Outlet
  const [outletName, setOutletName] = useState("");
  const [outletAddress, setOutletAddress] = useState("");
  const [outletPhone, setOutletPhone] = useState("");

  // New Member
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"MANAGER" | "CASHIER" | "WAREHOUSE" | "OWNER">("CASHIER");
  const [selectedOutlets, setSelectedOutlets] = useState<string[]>([]);

  const outletQuotaFull = outletQuota.max > 0 && outletQuota.current >= outletQuota.max;
  const userQuotaFull = userQuota.max > 0 && userQuota.current >= userQuota.max;

  function handleCreateOutlet(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createOutletAction({
        name: outletName,
        address: outletAddress || undefined,
        phone: outletPhone || undefined,
      });
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setOutletName("");
      setOutletAddress("");
      setOutletPhone("");
      setActiveForm("none");
      setFeedback({ type: "success", text: "Cabang baru berhasil ditambahkan." });
    });
  }

  function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await addTeamMemberAction({
        fullName,
        email,
        password: password || undefined,
        role,
        outletIds: selectedOutlets,
      });
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setFullName("");
      setEmail("");
      setPassword("");
      setSelectedOutlets([]);
      setActiveForm("none");
      setFeedback({ type: "success", text: "Karyawan berhasil ditambahkan." });
    });
  }

  function handleToggleMember(memberId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleMemberActiveAction(memberId);
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setFeedback({ type: "success", text: "Status karyawan diperbarui." });
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Tim &amp; Cabang
          </h1>
          <p className="text-sm tabular-nums text-muted-foreground">
            Cabang: {outletQuota.current}/{outletQuota.max === 0 ? "∞" : outletQuota.max} &middot; Karyawan:{" "}
            {userQuota.current}/{userQuota.max === 0 ? "∞" : userQuota.max} ({outletQuota.planName})
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={activeForm === "outlet" ? "secondary" : "outline"}
            size="sm"
            onClick={() => setActiveForm((prev) => (prev === "outlet" ? "none" : "outlet"))}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Cabang
          </Button>
          <Button
            type="button"
            variant={activeForm === "member" ? "secondary" : "default"}
            size="sm"
            onClick={() => setActiveForm((prev) => (prev === "member" ? "none" : "member"))}
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Tambah Karyawan
          </Button>
        </div>
      </div>

      {(outletQuotaFull || userQuotaFull) && (
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center">
          <div>
            <span className="font-semibold">Kuota Penuh — Upgrade Paket:</span>{" "}
            {outletQuotaFull && userQuotaFull
              ? "Kuota cabang dan karyawan"
              : outletQuotaFull
              ? "Kuota cabang"
              : "Kuota karyawan"}{" "}
            pada paket {outletQuota.planName} sudah mencapai batas.
          </div>
          <Link
            href="/app/settings/billing"
            className={buttonVariants({ variant: "outline", size: "sm", className: "shrink-0 bg-white" })}
          >
            Upgrade Paket
          </Link>
        </div>
      )}

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {activeForm === "outlet" && (
        <Card className="border-emerald-300">
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Store className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                Tambah Cabang / Outlet
              </CardTitle>
              <CardDescription>
                Stok dan shift kasir akan dipisahkan per cabang.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Tutup form tambah cabang"
              onClick={() => setActiveForm("none")}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </CardHeader>
          <CardContent>
            {outletQuotaFull ? (
              <p className="text-sm text-amber-800">
                Kuota cabang penuh ({outletQuota.current}/{outletQuota.max}). Silakan upgrade paket
                di halaman Langganan untuk menambah cabang baru.
              </p>
            ) : (
              <form onSubmit={handleCreateOutlet} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="outlet-name" className="text-xs">Nama Cabang</Label>
                  <Input
                    id="outlet-name"
                    value={outletName}
                    onChange={(e) => setOutletName(e.target.value)}
                    placeholder="Contoh: Cabang Sudirman"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="outlet-address" className="text-xs">Alamat (Opsional)</Label>
                    <Input
                      id="outlet-address"
                      value={outletAddress}
                      onChange={(e) => setOutletAddress(e.target.value)}
                      placeholder="Jl. Sudirman No. 5"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="outlet-phone" className="text-xs">No. Telepon (Opsional)</Label>
                    <Input
                      id="outlet-phone"
                      value={outletPhone}
                      onChange={(e) => setOutletPhone(e.target.value)}
                      placeholder="0812..."
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setActiveForm("none")}>
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={isPending}>
                    {isPending ? "Menyimpan…" : "Simpan Cabang"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {activeForm === "member" && (
        <Card className="border-emerald-300">
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserPlus className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                Tambah Karyawan
              </CardTitle>
              <CardDescription>
                Buat akun karyawan baru dan tentukan role serta akses cabangnya.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Tutup form tambah karyawan"
              onClick={() => setActiveForm("none")}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </CardHeader>
          <CardContent>
            {userQuotaFull ? (
              <p className="text-sm text-amber-800">
                Kuota karyawan penuh ({userQuota.current}/{userQuota.max}). Silakan upgrade paket di
                halaman Langganan untuk menambah karyawan baru.
              </p>
            ) : (
              <form onSubmit={handleAddMember} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="member-name" className="text-xs">Nama Lengkap</Label>
                    <Input
                      id="member-name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Siti Aminah"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="member-email" className="text-xs">Email</Label>
                    <Input
                      id="member-email"
                      type="email"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="kasir@toko.id"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="member-password" className="text-xs">Password Awal</Label>
                    <Input
                      id="member-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 6 karakter (jika akun baru)"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="member-role" className="text-xs">Role</Label>
                    <select
                      id="member-role"
                      value={role}
                      onChange={(e) =>
                        setRole(e.target.value as "MANAGER" | "CASHIER" | "WAREHOUSE" | "OWNER")
                      }
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="CASHIER">Kasir</option>
                      <option value="WAREHOUSE">Staff Gudang</option>
                      <option value="MANAGER">Manager</option>
                      <option value="OWNER">Owner</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Akses Cabang (kosongkan = semua cabang)</Label>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {outlets.map((o) => {
                      const checked = selectedOutlets.includes(o.id);
                      return (
                        <label
                          key={o.id}
                          className="flex items-center gap-1.5 rounded border border-border px-2 py-1 text-xs"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedOutlets((prev) => [...prev, o.id]);
                              } else {
                                setSelectedOutlets((prev) => prev.filter((id) => id !== o.id));
                              }
                            }}
                          />
                          {o.name}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setActiveForm("none")}>
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={isPending}>
                    {isPending ? "Menyimpan…" : "Tambah ke Tim"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Daftar Cabang ({outlets.length})</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {outlets.map((o) => (
            <Card key={o.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm">{o.name}</CardTitle>
                  <Badge variant={o.isActive ? "success" : "secondary"}>
                    {o.isActive ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>
                <CardDescription className="text-xs">
                  {o.address || "Belum ada alamat"} {o.phone ? `• ${o.phone}` : ""}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Daftar Anggota Tim ({members.length})</h2>
        <div className="overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-zinc-50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Nama</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Akses Cabang</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {members.map((m) => {
                const isSelf = m.id === currentMemberId;
                return (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{m.fullName}</p>
                        {isSelf && <Badge variant="outline">Akun Anda</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">{m.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{getRoleLabel(m.role)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {m.outletNames.length === 0 ? "Semua Cabang" : m.outletNames.join(", ")}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={m.isActive ? "success" : "secondary"}>
                        {m.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isSelf ? (
                        <span className="text-xs text-muted-foreground">Sedang login</span>
                      ) : m.isActive && confirmToggleId === m.id ? (
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={isPending}
                            onClick={() => {
                              setConfirmToggleId(null);
                              handleToggleMember(m.id);
                            }}
                          >
                            Ya, Nonaktifkan
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmToggleId(null)}
                          >
                            Batal
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => {
                            if (m.isActive) {
                              setConfirmToggleId(m.id);
                            } else {
                              handleToggleMember(m.id);
                            }
                          }}
                        >
                          {m.isActive ? "Nonaktifkan" : "Aktifkan"}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
