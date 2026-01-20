import React from "react";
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

  React.useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "photobooth_sessions") refresh();
    };
    window.addEventListener("storage", onStorage);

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

    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-2xl font-extrabold tracking-tight">
              Operator / Admin
            </div>
            <div className="mt-1 text-sm text-muted-foreground">
              Daftar sesi hasil foto dari kiosk. (Versi ini masih <b>MOCK</b> — data
              tersimpan di browser.)
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={refresh} className="rounded-full">
              Refresh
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
              Hapus Semua
            </Button>
          </div>
        </div>

        <Separator className="my-6" />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {sessions.length === 0 ? (
            <Card className="border-neutral-200">
              <CardHeader>
                <CardTitle className="text-lg">Belum ada sesi</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Jalankan kiosk di <b>{mockBooth.routes.kioskPath}</b>, ambil foto,
                lalu kembali ke sini.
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
                    className="w-full rounded-full bg-[#3B82F6] text-white hover:bg-[#2F6FE0]"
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