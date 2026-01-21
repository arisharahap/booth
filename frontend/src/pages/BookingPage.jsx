import React from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { CalendarIcon, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";

import TopLanguageBar from "@/components/minarsih/TopLanguageBar";
import Navbar from "@/components/minarsih/Navbar";
import { useLanguage } from "@/i18n/LanguageProvider";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { toast } from "@/hooks/use-toast";

import axios from "axios";

import PaymentModal from "@/components/booking/PaymentModal";
import { mockBooth, mockBooking, mockSite } from "@/mock/mock";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

async function loadFramesFromServer() {
  try {
    const res = await axios.get(`${API}/frames`);
    const data = Array.isArray(res.data) ? res.data : [];
    return data
      .filter((f) => f.active)
      .map((f) => ({
        id: f.id,
        name: f.name,
        src: f.urls?.r4 || f.urls?.original,
      }))
      .filter((f) => !!f.src);
  } catch {
    return [];
  }
}

function normalizeToDigits(s) {
  return (s || "").replace(/[^0-9]/g, "");
}

const schema = z.object({
  name: z.string().min(2, "Nama minimal 2 karakter"),
  email: z.string().email("Email tidak valid"),
  whatsapp: z
    .string()
    .min(8, "Nomor WhatsApp tidak valid")
    .regex(/^[0-9+ ]+$/, "Gunakan angka (boleh + dan spasi)"),
  date: z.date({ required_error: "Pilih tanggal" }),
  packageId: z.string().min(1, "Pilih paket"),
  printCopies: z.coerce
    .number()
    .int()
    .min(1, "Minimal 1")
    .max(10, "Maks 10"),
  frameId: z.string().min(1, "Pilih frame"),
});

function loadPreselectedFrameId() {
  try {
    return window.localStorage.getItem("photobooth_preselected_frame") || "";
  } catch {
    return "";
  }
}

export default function BookingPage() {
  const { lang, t } = useLanguage();
  const [frames, setFrames] = React.useState([]);
  const [payOpen, setPayOpen] = React.useState(false);
  const [lastBooking, setLastBooking] = React.useState(null);
  const [packages, setPackages] = React.useState(mockBooking.packages);

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: "",
      whatsapp: "",
      date: new Date(),
      packageId: mockBooking.packages[0]?.id || "",
      printCopies: 1,
      frameId: loadPreselectedFrameId(),
    },
  });

  React.useEffect(() => {
    let cancelled = false;

    // frames
    loadFrames(mockBooth.frames.manifestUrl).then((f) => {
      if (cancelled) return;
      setFrames(f);
      const pre = loadPreselectedFrameId();
      const exists = pre && f.some((x) => x.id === pre);
      if (!form.getValues("frameId")) {
        if (exists) form.setValue("frameId", pre);
        else if (f[0]?.id) form.setValue("frameId", f[0].id);
      }
    });

    // packages (backend)
    axios
      .get(`${API}/packages`)
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.data) && res.data.length) {
          setPackages(
            res.data.map((p) => ({
              id: p.id,
              label: p.label,
              durationMinutes: p.duration_minutes,
              price: p.price_idr,
            }))
          );
          // keep selection valid
          const current = form.getValues("packageId");
          const ok = res.data.some((p) => p.id === current);
          if (!ok && res.data[0]?.id) form.setValue("packageId", res.data[0].id);
        }
      })
      .catch(() => {
        // fallback to mock
      });

    return () => {
      cancelled = true;
    };
  }, [form]);

  const packageId = useWatch({ control: form.control, name: "packageId" });
  const frameId = useWatch({ control: form.control, name: "frameId" });
  const dateVal = useWatch({ control: form.control, name: "date" });

  const selectedPackage = packages.find((p) => p.id === packageId) || null;
  const selectedFrame = frames.find((f) => f.id === frameId) || null;

  const onSubmit = async (v) => {
    const localBooking = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      status: "pending_payment",
      name: v.name,
      email: v.email,
      whatsapp: v.whatsapp,
      whatsappDigits: normalizeToDigits(v.whatsapp),
      date: v.date.toISOString(),
      printCopies: v.printCopies,
      package: packages.find((p) => p.id === v.packageId) || null,
      frame: frames.find((f) => f.id === v.frameId) || null,
      startAt: null,
      expiresAt: null,
    };

    try {
      const bookingDateStr = v.date.toISOString().slice(0, 10);
      const res = await axios.post(`${API}/bookings`, {
        name: v.name,
        email: v.email,
        whatsapp: v.whatsapp,
        booking_date: bookingDateStr,
        package_id: v.packageId,
        frame_id: v.frameId,
        print_copies: v.printCopies,
      });

      // backend booking
      const b = res.data;
      const merged = {
        ...localBooking,
        id: b.id,
        status: b.status,
        date: b.booking_date,
      };

      setLastBooking(merged);
      setPayOpen(true);

      toast({
        title: "Booking dibuat",
        description:
          "Booking tersimpan di server. Pembayaran QRIS akan aktif setelah integrasi Duitku.",
      });
    } catch (e) {
      // Fallback: keep local so user can proceed
      const existing = (() => {
        try {
          return JSON.parse(
            window.localStorage.getItem("photobooth_bookings") || "[]"
          );
        } catch {
          return [];
        }
      })();
      window.localStorage.setItem(
        "photobooth_bookings",
        JSON.stringify([localBooking, ...existing])
      );

      setLastBooking(localBooking);
      setPayOpen(true);

      toast({
        title: "Booking dibuat (fallback)",
        description:
          "Server belum siap / gagal dihubungi. Booking disimpan sementara di browser.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <TopLanguageBar />
      <Navbar nav={mockSite.nav} />

      <section className="w-full bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="mb-6">
            <div className="text-3xl font-extrabold tracking-tight">Booking Photobooth</div>
            <div className="mt-1 text-sm text-muted-foreground">
              Isi data, pilih paket, pilih frame lebih dulu agar saat di booth tidak membuang waktu.
              Booking hanya berlaku untuk hari yang dipilih (jika tidak dipakai, hangus).
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <Card className="border-neutral-200">
              <CardHeader>
                <CardTitle className="text-lg">Form Booking</CardTitle>
              </CardHeader>
              <CardContent>
                <form className="grid gap-4" onSubmit={form.handleSubmit(onSubmit)}>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <Label>Nama</Label>
                      <Input placeholder="Nama Anda" {...form.register("name")} />
                      {form.formState.errors.name ? (
                        <div className="mt-1 text-xs text-destructive">{form.formState.errors.name.message}</div>
                      ) : null}
                    </div>
                    <div>
                      <Label>Gmail</Label>
                      <Input placeholder="nama@gmail.com" {...form.register("email")} />
                      {form.formState.errors.email ? (
                        <div className="mt-1 text-xs text-destructive">{form.formState.errors.email.message}</div>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <Label>WhatsApp</Label>
                      <Input placeholder="08xxxx / +62xxxx" {...form.register("whatsapp")} />
                      {form.formState.errors.whatsapp ? (
                        <div className="mt-1 text-xs text-destructive">{form.formState.errors.whatsapp.message}</div>
                      ) : null}
                    </div>

                    <div>
                      <Label>Tanggal</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full justify-between rounded-lg"
                          >
                            {dateVal
                              ? format(dateVal, "PPP", { locale: idLocale })
                              : "Pilih tanggal"}
                            <CalendarIcon className="ml-2 h-4 w-4" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={dateVal}
                            onSelect={(d) => d && form.setValue("date", d)}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      {form.formState.errors.date ? (
                        <div className="mt-1 text-xs text-destructive">{form.formState.errors.date.message}</div>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <Label>Paket / Durasi</Label>
                      <Select value={packageId} onValueChange={(v) => form.setValue("packageId", v)}>
                        <SelectTrigger className="rounded-lg">
                          <SelectValue placeholder="Pilih paket" />
                        </SelectTrigger>
                        <SelectContent>
                          {packages.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {form.formState.errors.packageId ? (
                        <div className="mt-1 text-xs text-destructive">{form.formState.errors.packageId.message}</div>
                      ) : null}
                      <div className="mt-1 text-xs text-muted-foreground">
                        Harga dapat Anda ubah kapan saja lewat setting/admin nanti.
                      </div>
                    </div>

                    <div>
                      <Label>Jumlah Copy Print</Label>
                      <Input type="number" min={1} max={10} {...form.register("printCopies")} />
                      {form.formState.errors.printCopies ? (
                        <div className="mt-1 text-xs text-destructive">{form.formState.errors.printCopies.message}</div>
                      ) : null}
                      <div className="mt-1 text-xs text-muted-foreground">
                        Ini jumlah lembar cetak dari hasil sesi.
                      </div>
                    </div>
                  </div>

                  <div>
                    <Label>Pilih Frame</Label>
                    <Select value={frameId} onValueChange={(v) => form.setValue("frameId", v)}>
                      <SelectTrigger className="rounded-lg">
                        <SelectValue placeholder="Pilih frame" />
                      </SelectTrigger>
                      <SelectContent>
                        {frames.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {form.formState.errors.frameId ? (
                      <div className="mt-1 text-xs text-destructive">{form.formState.errors.frameId.message}</div>
                    ) : null}
                  </div>

                  <Button
                    type="submit"
                    className="mt-2 w-full rounded-full bg-[#3B82F6] text-white hover:bg-[#2F6FE0]"
                  >
                    Lanjut Pembayaran <ChevronRight className="ml-2 h-4 w-4" />
                  </Button>

                  <div className="text-xs text-muted-foreground">
                    Status saat ini: data booking masih <b>MOCK</b> (disimpan di browser). Setelah backend aktif,
                    booking + pembayaran akan tersimpan di MongoDB.
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card className="border-neutral-200">
              <CardHeader>
                <CardTitle className="text-lg">Ringkasan</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl border p-4">
                  <div className="text-sm text-muted-foreground">Paket</div>
                  <div className="mt-1 text-base font-bold text-neutral-900">
                    {selectedPackage ? selectedPackage.label : "-"}
                  </div>
                  <div className="mt-2 text-sm text-muted-foreground">Total</div>
                  <div className="mt-1 text-2xl font-extrabold">
                    Rp {Number(selectedPackage?.price || 0).toLocaleString("id-ID")}
                  </div>
                </div>

                <div className="rounded-xl border p-4">
                  <div className="text-sm text-muted-foreground">Frame dipilih</div>
                  <div className="mt-1 text-base font-bold text-neutral-900">
                    {selectedFrame ? selectedFrame.name : "-"}
                  </div>
                  {selectedFrame ? (
                    <div className="mt-3 aspect-[2/3] overflow-hidden rounded-lg border bg-muted">
                      <img src={selectedFrame.src} alt="frame" className="h-full w-full object-contain" />
                    </div>
                  ) : null}
                </div>

                <div className="rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground">
                  Setelah pembayaran sukses, booth akan menampilkan booking hari ini.
                  Jika tidak dipakai pada hari itu, booking dianggap hangus.
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <PaymentModal open={payOpen} onOpenChange={setPayOpen} booking={lastBooking} />
    </div>
  );
}
