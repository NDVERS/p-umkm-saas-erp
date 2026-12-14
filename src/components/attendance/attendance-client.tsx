"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  KeyRound,
  LocateFixed,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FeedbackBanner } from "@/components/ui/feedback-banner";
import { formatJakartaTime } from "@/lib/utils";
import {
  kioskClockAction,
  mobileClockInAction,
  mobileClockOutAction,
  setMemberPinAction,
  updateOutletGeofenceAction,
} from "@/app/app/attendance/actions";

export interface AttendanceRecordItem {
  id: string;
  date: string;
  employeeName: string;
  role: string;
  clockInAt: string;
  clockOutAt: string | null;
  clockInMode: "MOBILE_GPS" | "KIOSK_PIN";
  isWithinGeofence: boolean | null;
  status: string;
  notes: string | null;
}

export interface TeamPinItem {
  memberId: string;
  fullName: string;
  role: string;
  hasPin: boolean;
}

interface AttendanceClientProps {
  outletName: string;
  currentMemberId: string;
  canUseKiosk: boolean;
  canViewAll: boolean;
  geofence: {
    latitude: number | null;
    longitude: number | null;
    radiusMeters: number;
  };
  myTodayLog: {
    clockInAt: string;
    clockOutAt: string | null;
    clockInMode: string;
  } | null;
  logs: AttendanceRecordItem[];
  teamMembers: TeamPinItem[];
}

export function AttendanceClient({
  outletName,
  currentMemberId,
  canUseKiosk,
  canViewAll,
  geofence,
  myTodayLog,
  logs,
  teamMembers,
}: AttendanceClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"self" | "kiosk" | "recap">("self");
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Self GPS & PIN
  const [selfNotes, setSelfNotes] = useState("");
  const [selfPin, setSelfPin] = useState("");
  const [gettingLocation, setGettingLocation] = useState(false);

  // Kiosk
  const [kioskPin, setKioskPin] = useState("");

  // Recap filter
  const [filterDate, setFilterDate] = useState("");
  const [searchEmployee, setSearchEmployee] = useState("");

  // Geofence form
  const [latInput, setLatInput] = useState(geofence.latitude !== null ? String(geofence.latitude) : "");
  const [lngInput, setLngInput] = useState(geofence.longitude !== null ? String(geofence.longitude) : "");
  const [radiusInput, setRadiusInput] = useState(String(geofence.radiusMeters));

  // Team PIN inputs
  const [memberPins, setMemberPins] = useState<Record<string, string>>({});

  const geofenceActive = geofence.latitude !== null && geofence.longitude !== null;

  function readBrowserLocation(): Promise<{ lat: number; lng: number } | null> {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  }

  async function handleMobileClockIn() {
    setFeedback(null);
    setGettingLocation(true);
    const coords = await readBrowserLocation();
    setGettingLocation(false);

    startTransition(async () => {
      const res = await mobileClockInAction({
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        notes: selfNotes || undefined,
      });

      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setSelfNotes("");
      setFeedback({ type: "success", text: "Clock-In berhasil dicatat." });
      router.refresh();
    });
  }

  function handleMobileClockOut() {
    setFeedback(null);
    startTransition(async () => {
      const res = await mobileClockOutAction();
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setFeedback({ type: "success", text: "Clock-Out berhasil dicatat." });
      router.refresh();
    });
  }

  function handleSaveSelfPin(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await setMemberPinAction({
        memberId: currentMemberId,
        pin: selfPin,
      });
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setSelfPin("");
      setFeedback({ type: "success", text: "PIN Kiosk Anda berhasil disimpan." });
      router.refresh();
    });
  }

  function handleKioskSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await kioskClockAction(kioskPin);
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setKioskPin("");
      const label = res.actionType === "CLOCK_IN" ? "Clock-In" : "Clock-Out";
      setFeedback({
        type: "success",
        text: `${label} berhasil untuk ${res.employeeName}.`,
      });
      router.refresh();
    });
  }

  async function handleFillCurrentLocation() {
    setFeedback(null);
    const coords = await readBrowserLocation();
    if (!coords) {
      setFeedback({
        type: "error",
        text: "Tidak dapat membaca lokasi browser. Pastikan izin GPS diaktifkan.",
      });
      return;
    }
    setLatInput(coords.lat.toFixed(6));
    setLngInput(coords.lng.toFixed(6));
  }

  function handleSaveGeofence(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const lat = latInput.trim() === "" ? null : Number(latInput);
      const lng = lngInput.trim() === "" ? null : Number(lngInput);
      const res = await updateOutletGeofenceAction({
        latitude: lat,
        longitude: lng,
        geofenceRadiusMeters: Number(radiusInput) || 100,
      });
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setFeedback({ type: "success", text: "Pengaturan Geofence cabang disimpan." });
      router.refresh();
    });
  }

  function handleAssignMemberPin(memberId: string) {
    const pin = memberPins[memberId] ?? "";
    setFeedback(null);
    startTransition(async () => {
      const res = await setMemberPinAction({ memberId, pin });
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setMemberPins((prev) => ({ ...prev, [memberId]: "" }));
      setFeedback({ type: "success", text: "PIN karyawan berhasil diperbarui." });
      router.refresh();
    });
  }

  const filteredLogs = logs.filter((l) => {
    const matchDate = !filterDate || l.date === filterDate;
    const q = searchEmployee.trim().toLowerCase();
    const matchName = !q || l.employeeName.toLowerCase().includes(q);
    return matchDate && matchName;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Absensi Karyawan
          </h1>
          <p className="text-sm text-muted-foreground">
            Cabang aktif: <span className="font-medium text-zinc-900">{outletName}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeTab === "self" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab("self")}
          >
            <MapPin className="h-4 w-4" />
            Absensi Saya (GPS)
          </Button>
          {canUseKiosk && (
            <Button
              variant={activeTab === "kiosk" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveTab("kiosk")}
            >
              <KeyRound className="h-4 w-4" />
              Kiosk PIN Kasir
            </Button>
          )}
          {canViewAll && (
            <Button
              variant={activeTab === "recap" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveTab("recap")}
            >
              <Users className="h-4 w-4" />
              Rekap &amp; Pengaturan
            </Button>
          )}
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {activeTab === "self" && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Clock-In / Clock-Out Mobile</CardTitle>
                <Badge variant={geofenceActive ? "success" : "secondary"}>
                  {geofenceActive
                    ? `Geofence ${geofence.radiusMeters}m`
                    : "Geofence Nonaktif"}
                </Badge>
              </div>
              <CardDescription>
                {geofenceActive
                  ? "Lokasi GPS Anda akan diverifikasi terhadap radius cabang."
                  : "Catat kehadiran harian Anda di cabang aktif."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {myTodayLog ? (
                <div className="space-y-3 rounded-md border border-border bg-zinc-50 p-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Masuk ({myTodayLog.clockInMode})</span>
                    <span className="font-semibold tabular-nums">
                      {formatJakartaTime(myTodayLog.clockInAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Pulang</span>
                    <span className="font-semibold tabular-nums">
                      {myTodayLog.clockOutAt
                        ? formatJakartaTime(myTodayLog.clockOutAt)
                        : "Belum Clock-Out"}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="selfNotes" className="text-xs">Catatan (Opsional)</Label>
                  <Input
                    id="selfNotes"
                    value={selfNotes}
                    onChange={(e) => setSelfNotes(e.target.value)}
                    placeholder="Contoh: Shift pagi"
                  />
                </div>
              )}

              {!myTodayLog && (
                <Button
                  className="w-full"
                  disabled={isPending || gettingLocation}
                  onClick={handleMobileClockIn}
                >
                  <Clock className="h-4 w-4" />
                  {gettingLocation
                    ? "Membaca Lokasi GPS…"
                    : isPending
                    ? "Menyimpan…"
                    : "Clock-In Sekarang"}
                </Button>
              )}

              {myTodayLog && !myTodayLog.clockOutAt && (
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={isPending}
                  onClick={handleMobileClockOut}
                >
                  <Clock className="h-4 w-4" />
                  {isPending ? "Menyimpan…" : "Clock-Out Sekarang"}
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">PIN Kiosk Saya</CardTitle>
              <CardDescription>
                Atur 4–6 digit PIN untuk absen cepat di terminal Kasir tanpa login HP.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveSelfPin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="selfPin">PIN Baru (4–6 digit angka)</Label>
                  <Input
                    id="selfPin"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={selfPin}
                    onChange={(e) => setSelfPin(e.target.value.replace(/\D/g, ""))}
                    placeholder="••••"
                    required
                  />
                </div>
                <Button type="submit" variant="secondary" disabled={isPending}>
                  <ShieldCheck className="h-4 w-4" />
                  Simpan PIN Saya
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "kiosk" && canUseKiosk && (
        <Card className="mx-auto max-w-sm">
          <CardHeader className="text-center">
            <CardTitle>Kiosk Absensi Kasir</CardTitle>
            <CardDescription>
              Masukkan 4–6 digit PIN karyawan untuk Clock-In atau Clock-Out di {outletName}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleKioskSubmit} className="space-y-4">
              <Input
                type="password"
                inputMode="numeric"
                aria-label="PIN Kiosk Karyawan"
                maxLength={6}
                value={kioskPin}
                onChange={(e) => setKioskPin(e.target.value.replace(/\D/g, ""))}
                placeholder="Masukkan PIN…"
                className="h-12 text-center font-mono text-xl tracking-widest"
                required
              />
              <div className="grid grid-cols-3 gap-2">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "←"].map((key) => (
                  <Button
                    key={key}
                    type="button"
                    variant="outline"
                    className="h-11 text-base font-semibold"
                    onClick={() => {
                      if (key === "C") setKioskPin("");
                      else if (key === "←") setKioskPin((p) => p.slice(0, -1));
                      else if (kioskPin.length < 6) setKioskPin((p) => p + key);
                    }}
                  >
                    {key}
                  </Button>
                ))}
              </div>
              <Button type="submit" size="lg" className="w-full" disabled={isPending || kioskPin.length < 4}>
                {isPending ? "Memverifikasi…" : "Clock-In / Clock-Out"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === "recap" && canViewAll && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Pengaturan Geofence ({outletName})</CardTitle>
                <CardDescription>
                  Jika koordinat diisi, karyawan yang absen via HP wajib berada di dalam radius.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveGeofence} className="space-y-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor="geofence-lat" className="text-xs">Latitude</Label>
                      <Input
                        id="geofence-lat"
                        value={latInput}
                        onChange={(e) => setLatInput(e.target.value)}
                        placeholder="-6.917464"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="geofence-lng" className="text-xs">Longitude</Label>
                      <Input
                        id="geofence-lng"
                        value={lngInput}
                        onChange={(e) => setLngInput(e.target.value)}
                        placeholder="107.619123"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="geofence-radius" className="text-xs">Radius (meter)</Label>
                      <Input
                        id="geofence-radius"
                        type="number"
                        min={10}
                        max={5000}
                        value={radiusInput}
                        onChange={(e) => setRadiusInput(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={handleFillCurrentLocation}>
                      <LocateFixed className="h-3.5 w-3.5" />
                      Ambil Lokasi Saat Ini
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setLatInput("");
                        setLngInput("");
                      }}
                    >
                      Kosongkan
                    </Button>
                    <Button type="submit" size="sm" disabled={isPending}>
                      Simpan Geofence
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">PIN Kiosk Tim</CardTitle>
                <CardDescription>
                  Tetapkan atau reset PIN 4–6 digit untuk karyawan di toko ini.
                </CardDescription>
              </CardHeader>
              <CardContent className="max-h-52 space-y-2 overflow-y-auto">
                {teamMembers.map((m) => (
                  <div key={m.memberId} className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-[140px] flex-1">
                      <p className="truncate text-sm font-medium">{m.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        {m.role} &middot; {m.hasPin ? "PIN Aktif" : "Belum ada PIN"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="PIN baru"
                        className="h-8 w-24 text-xs"
                        value={memberPins[m.memberId] ?? ""}
                        onChange={(e) =>
                          setMemberPins((prev) => ({
                            ...prev,
                            [m.memberId]: e.target.value.replace(/\D/g, ""),
                          }))
                        }
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isPending || (memberPins[m.memberId]?.length ?? 0) < 4}
                        onClick={() => handleAssignMemberPin(m.memberId)}
                      >
                        Set
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Rekap Kehadiran ({outletName})</h2>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <Input
                type="date"
                aria-label="Filter tanggal absensi"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="w-full sm:w-40"
              />
              <Input
                aria-label="Cari nama karyawan"
                value={searchEmployee}
                onChange={(e) => setSearchEmployee(e.target.value)}
                placeholder="Cari karyawan…"
                className="w-full sm:w-48"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-zinc-50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Karyawan</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Clock-In</th>
                  <th className="px-4 py-3">Clock-Out</th>
                  <th className="px-4 py-3">Geofence</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                      Belum ada data absensi.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 font-mono text-xs">{l.date}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{l.employeeName}</p>
                        <p className="text-xs text-muted-foreground">{l.role}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{l.clockInMode}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        {formatJakartaTime(l.clockInAt)}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        {l.clockOutAt ? formatJakartaTime(l.clockOutAt) : "-"}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {l.isWithinGeofence === null
                          ? "-"
                          : l.isWithinGeofence
                          ? "Dalam Radius"
                          : "Luar Radius"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="success">{l.status}</Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
