"use client";

import { useActionState } from "react";
import { createWorkspaceAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function OnboardingPage() {
  const [state, formAction, pending] = useActionState(createWorkspaceAction, null);

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Langkah 1 dari 1
          </span>
          <CardTitle className="text-xl">Buat Workspace Bisnis Anda</CardTitle>
          <CardDescription>
            Siapkan profil toko dan cabang pertama Anda. Anda langsung mendapatkan
            akses Trial 14 hari.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="space-y-4">
            {state?.error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {state.error}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="businessName">Nama Bisnis / Toko</Label>
              <Input
                id="businessName"
                name="businessName"
                placeholder="Contoh: Toko Berkah Jaya"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="outletName">Nama Cabang Pertama</Label>
              <Input
                id="outletName"
                name="outletName"
                defaultValue="Cabang Utama"
                placeholder="Contoh: Cabang Pusat"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="outletAddress">Alamat Cabang (Opsional)</Label>
              <Input
                id="outletAddress"
                name="outletAddress"
                placeholder="Jl. Merdeka No. 12, Bandung"
              />
            </div>
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Menyiapkan Workspace..." : "Mulai Gunakan KasirKu ERP"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
