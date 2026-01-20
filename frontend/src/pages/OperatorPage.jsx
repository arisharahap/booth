import React from "react";
// Operator page: handles PIN auth + booking management.

import axios from "axios";
import { Download, Printer, Search, ShieldCheck, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/hooks/use-toast";

import { mockBooth } from "@/mock/mock";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function loadSessions() {
  try {
    return JSON.parse(window.localStorage.getItem("photobooth_sessions") || "[]");
  } catch {
    return [];
  }
}

function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function printImage(dataUrl) {
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) return;
  win.document.open();
  win.document.write(`
    <html>
      <head>
        <title>Print</title>
        <style>
          @page { margin: 0; }
          html, body { margin: 0; padding: 0; }
          img { width: 100%; height: auto; display: block; }
        </style>
      </head>
      <body>
        <img src="${dataUrl}" />
        <script>
          setTimeout(() => { window.print(); }, 250);
        </script>
      </body>
    </html>
  `);
  win.document.close();
}

function getToken() {
  try {
    return window.localStorage.getItem("operator_token") || "";
  } catch {
    return "";
  }
}

function setToken(token) {
  try {
    window.localStorage.setItem("operator_token", token);
  } catch {
    // ignore
  }
}

export default function OperatorPage() {
  const [sessions, setSessions] = React.useState(() => loadSessions());

  // operator auth
  const [pin, setPin] = React.useState("");
  const [auth, setAuth] = React.useState(() => ({
    token: getToken(),
    operator: null,
  }));

  // bookings
  const [bookings, setBookings] = React.useState([]);
  const [queryWa, setQueryWa] = React.useState("");
  const [queryEmail, setQueryEmail] = React.useState("");

  const refresh = () => setSessions(loadSessions());

  const authHeaders = React.useMemo(() => {
    const t = auth.token;
    return t ? { Authorization: `Bearer ${t}` } : {};
  }, [auth.token]);

  const loadMe = React.useCallback(async () => {
    if (!auth.token) return;
    try {
      const res = await axios.get(`${API}/operators/me`, { headers: authHeaders });
      setAuth((prev) => ({ ...prev, operator: res.data }));
    } catch {
      // token invalid
      setAuth({ token: "", operator: null });
      setToken("");
    }
  }, [auth.token, authHeaders]);

  const loadTodayBookings = React.useCallback(async () => {
    if (!auth.token) return;
    try {
      const res = await axios.get(`${API}/bookings/today`, { headers: authHeaders });
      setBookings(Array.isArray(res.data) ? res.data : []);
    } catch {
      toast({
        title: "Gagal memuat booking",
        description: "Pastikan PIN benar dan server aktif.",
        variant: "destructive",
      });
    }
  }, [auth.token, authHeaders]);

  React.useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "photobooth_sessions") refresh();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  React.useEffect(() => {
    loadMe();
    loadTodayBookings();
  }, [loadMe, loadTodayBookings]);

  const login = async () => {
    try {
      const res = await axios.post(`${API}/operators/login`, { pin });
      setAuth({ token: res.data.token, operator: res.data.operator });
      setToken(res.data.token);
      toast({ title: "Login berhasil" });
      setPin("");
    } catch {
      toast({ title: "PIN salah", variant: "destructive" });
    }
  };

  const markPaid = async (bookingId) => {
    try {
      await axios.post(
        `${API}/bookings/${bookingId}/mark_paid`,
        { method: "offline" },
        { headers: authHeaders }
      );
      toast({ title: "Status: PAID" });
      loadTodayBookings();
    } catch (e) {
      toast({
        title: "Gagal tandai lunas",
        description: e?.response?.data?.detail || "Coba lagi.",
        variant: "destructive",
      });
    }
  };

  const startBooth = async (bookingId) => {
    try {
      const res = await axios.post(
        `${API}/booth/start`,
        { booking_id: bookingId },
        { headers: authHeaders }
      );
      const active = res.data;
      window.localStorage.setItem(
        "photobooth_active_booking_server",
        JSON.stringify(active)
      );
      window.location.href = mockBooth.routes.kioskPath;
    } catch (e) {
      toast({
        title: "Gagal mulai booth",
        description: e?.response?.data?.detail || "Coba lagi.",
        variant: "destructive",
      });
    }
  };

  const searchBookings = async () => {
    if (!auth.token) return;
    try {
      const today = new Date();
      const yyyyMmDd = today.toISOString().slice(0, 10);
      const res = await axios.post(
        `${API}/bookings/search`,
        { booking_date: yyyyMmDd, whatsapp: queryWa || null, email: queryEmail || null },
        { headers: authHeaders }
      );
      setBookings(Array.isArray(res.data) ? res.data : []);
    } catch {
      toast({ title: "Search gagal", variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-2xl font-extrabold tracking-tight">
              Operator / Admin
            </div>
            <div className="mt-1 text-sm text-muted-foreground">
              Login PIN untuk akses booking hari ini, tandai lunas (offline), dan mulai sesi booth.
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            {auth.token ? (
              <Button
                variant="outline"
                className="rounded-full"
                onClick={() => {
                  setAuth({ token: "", operator: null });
                  setToken("");
                  toast({ title: "Logout" });
                }}
              >
                <ShieldCheck className="mr-2 h-4 w-4" />
                Logout
              </Button>
            ) : null}
            <Button variant="outline" onClick={refresh} className="rounded-full">
              Refresh Sesi Foto
            </Button>
            <Button
              variant="destructive"
              className="rounded-full"
              onClick={() => {
                if (!window.confirm("Hapus semua sesi dari perangkat ini?")) return;
                window.localStorage.removeItem("photobooth_sessions");
                refresh();
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Hapus Sesi Lokal
            </Button>
          </div>
        </div>

        <Separator className="my-6" />

        {!auth.token ? (
          <Card className="border-neutral-200">
            <CardHeader>
              <CardTitle className="text-lg">Login Operator (PIN)</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-[280px_180px] md:items-end">
              <div>
                <Label>PIN</Label>
                <Input
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Masukkan PIN"
                  type="password"
                />
                <div className="mt-1 text-xs text-muted-foreground">
                  PIN seed awal: <b>170304</b>
                </div>
              </div>
              <Button
                className="rounded-full bg-neutral-900 text-white hover:bg-neutral-800"
                onClick={login}
              >
                <ShieldCheck className="mr-2 h-4 w-4" /> Login
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1fr]">
              <Card className="border-neutral-200">
                <CardHeader>
                  <CardTitle className="text-lg">Search Booking (Hari Ini)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div>
                      <Label>WhatsApp</Label>
                      <Input
                        value={queryWa}
                        onChange={(e) => setQueryWa(e.target.value)}
                        placeholder="08xxxx"
                      />
                    </div>
                    <div>
                      <Label>Email</Label>
                      <Input
                        value={queryEmail}
                        onChange={(e) => setQueryEmail(e.target.value)}
                        placeholder="nama@gmail.com"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      className="rounded-full bg-neutral-900 text-white hover:bg-neutral-800"
                      onClick={searchBookings}
                    >
                      <Search className="mr-2 h-4 w-4" /> Cari
                    </Button>
                    <Button
                      variant="outline"
                      className="rounded-full"
                      onClick={loadTodayBookings}
                    >
                      Lihat Semua Hari Ini
                    </Button>
                  </div>

                  <div className="text-xs text-muted-foreground">
                    Booking hangus jika bukan tanggal hari ini (WIB).
                  </div>
                </CardContent>
              </Card>

              <Card className="border-neutral-200">
                <CardHeader>
                  <CardTitle className="text-lg">Booking Hari Ini</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {bookings.length === 0 ? (
                    <div className="text-sm text-muted-foreground">
                      Tidak ada booking yang tampil. Buat booking di <b>/booking</b>.
                    </div>
                  ) : null}

                  <div className="space-y-3">
                    {bookings.map((b) => (
                      <div
                        key={b.id}
                        className="rounded-2xl border border-neutral-200 bg-white p-4"
                      >
                        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                          <div>
                            <div className="text-sm font-bold text-neutral-900">{b.name}</div>
                            <div className="mt-1 text-xs text-muted-foreground">
                              {b.email} • {b.whatsapp}
                            </div>
                            <div className="mt-2 text-xs text-muted-foreground">
                              Paket: <b>{b.package_id}</b> • Frame: <b>{b.frame_id}</b> • Copy: <b>{b.print_copies}</b>
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                              Status: <b>{b.status}</b>
                            </div>
                          </div>

                          <div className="flex flex-col gap-2 sm:flex-row">
                            <Button
                              variant="outline"
                              className="rounded-full"
                              onClick={() => markPaid(b.id)}
                              disabled={b.status !== "pending_payment"}
                            >
                              Tandai Lunas
                            </Button>
                            <Button
                              className="rounded-full bg-neutral-900 text-white hover:bg-neutral-800"
                              onClick={() => {
                                // Start session server-side, then open booth
                                startBooth(b.id);
                              }}
                              disabled={b.status !== "paid" && b.status !== "active"}
                            >
                              Mulai Booth
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </>
        )}

        <Separator className="my-8" />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {sessions.length === 0 ? (
            <Card className="border-neutral-200">
              <CardHeader>
                <CardTitle className="text-lg">Sesi Foto (Lokal)</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Jalankan kiosk di <b>{mockBooth.routes.kioskPath}</b>, ambil foto, lalu kembali ke sini.
                <div className="mt-2 text-xs text-muted-foreground">
                  Catatan: sesi foto masih tersimpan <b>MOCK</b> di browser. Nanti bisa dipindah ke backend.
                </div>
              </CardContent>
            </Card>
          ) : null}

          {sessions.map((s) => (
            <Card key={s.id} className="border-neutral-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{s.label}</CardTitle>
                <div className="text-xs text-muted-foreground">
                  {new Date(s.createdAt).toLocaleString("id-ID")} • {s.layout} • {s.shots} jepret
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {s.preview ? (
                  <img
                    src={s.preview}
                    alt="preview"
                    className="w-full rounded-lg border object-cover"
                  />
                ) : (
                  <div className="rounded-lg border bg-muted p-4 text-sm text-muted-foreground">
                    Preview tidak tersedia.
                  </div>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="outline"
                    className="w-full rounded-full"
                    onClick={() => {
                      if (!s.output) return;
                      downloadDataUrl(s.output, `photobooth-${s.id}.jpg`);
                    }}
                    disabled={!s.output}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Download
                  </Button>

                  <Button
                    className="w-full rounded-full bg-neutral-900 text-white hover:bg-neutral-800"
                    onClick={() => {
                      if (!s.output) return;
                      printImage(s.output);
                    }}
                    disabled={!s.output}
                  >
                    <Printer className="mr-2 h-4 w-4" />
                    Print Ulang
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}