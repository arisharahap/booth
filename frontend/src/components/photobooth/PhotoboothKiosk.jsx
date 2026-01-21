import React from "react";
import axios from "axios";
import { Camera, Check, Download, Loader2, Printer, RefreshCcw, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function dataUrlFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function storeSessions(sessions) {
  window.localStorage.setItem("photobooth_sessions", JSON.stringify(sessions));
}

function loadSessions() {
  try {
    return JSON.parse(window.localStorage.getItem("photobooth_sessions") || "[]");
  } catch {
    return [];
  }
}

function storeUserFrames(frames) {
  window.localStorage.setItem("photobooth_user_frames", JSON.stringify(frames));
}

function loadUserFrames() {
  try {
    return JSON.parse(window.localStorage.getItem("photobooth_user_frames") || "[]");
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

function printImageCopies(dataUrl, copies) {
  const n = Math.max(1, Math.min(10, Number(copies || 1)));
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) return;

  const pages = new Array(n)
    .fill(0)
    .map(
      () =>
        `<div class="page"><img src="${dataUrl}" /></div>`
    )
    .join("\n");

  win.document.open();
  win.document.write(`
    <html>
      <head>
        <title>Print</title>
        <style>
          @page { margin: 0; }
          html, body { margin: 0; padding: 0; }
          .page { page-break-after: always; }
          img { width: 100%; height: auto; display: block; }
        </style>
      </head>
      <body>
        ${pages}
        <script>
          setTimeout(() => { window.print(); }, 250);
        </script>
      </body>
    </html>
  `);
  win.document.close();
}

function readOperatorToken() {
  try {
    return window.localStorage.getItem("operator_token") || "";
  } catch {
    return "";
  }
}

function getAuthHeaders() {
  const t = readOperatorToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

function computeRemainingMs(booking) {
  const expires = booking?.expires_at || booking?.expiresAt;
  if (!expires) return null;
  const endMs = new Date(expires).getTime();
  const nowMs = Date.now();
  return endMs - nowMs;
}

function Chip({ children, checked }) {
  return (
    <div
      className="flex items-center justify-between gap-3 rounded-full border-2 border-neutral-900 bg-[#CFE9FF]/50 px-5 py-3"
    >
      <div className="text-[14px] font-semibold text-neutral-900 sm:text-[16px]">
        {children}
      </div>
      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#64E1F5]">
        <Check className="h-4 w-4 text-neutral-900" />
      </div>
    </div>
  );
}

export default function PhotoboothKiosk({ config, booking }) {
  const videoRef = React.useRef(null);
  const canvasRef = React.useRef(null);

  const [step, setStep] = React.useState("frame"); // frame | capture | preview
  const [busy, setBusy] = React.useState(false);
  const [countdown, setCountdown] = React.useState(0);

  const [layout, setLayout] = React.useState("grid4"); // single | strip2 | grid4
  const [shots, setShots] = React.useState(4);

  const [frames, setFrames] = React.useState([]);
  const [selectedFrameId, setSelectedFrameId] = React.useState(null);

  const [captures, setCaptures] = React.useState([]); // array of dataUrl
  const [output, setOutput] = React.useState(null); // composite dataUrl

  const [cameraError, setCameraError] = React.useState("");

  // Load frames manifest + user frames

  // --- Booking/session (server) ---
  const [serverBooking, setServerBooking] = React.useState(() => booking || null);
  const [timeLeftMs, setTimeLeftMs] = React.useState(() => computeRemainingMs(booking));
  const [graceMs, setGraceMs] = React.useState(0);
  const [locked, setLocked] = React.useState(false);

  React.useEffect(() => {
    setServerBooking(booking || null);
    setTimeLeftMs(computeRemainingMs(booking));
    setGraceMs(0);
    setLocked(false);
  }, [booking]);

  // tick timer if active
  React.useEffect(() => {
    const id = window.setInterval(() => {
      const b = serverBooking;
      const rem = computeRemainingMs(b);
      if (rem === null) return;

      if (rem <= 0) {
        // grace period 10s
        if (graceMs < 10000) {
          setGraceMs((g) => Math.min(10000, g + 1000));
          setTimeLeftMs(0);
        } else {
          setLocked(true);
        }
        return;
      }

      setTimeLeftMs(rem);
    }, 1000);
    return () => window.clearInterval(id);
  }, [serverBooking, graceMs]);

  const canUseBooth = React.useMemo(() => {
    // Production: booth requires booking
    if (!serverBooking) return false;
    const st = serverBooking.status;
    return (st === "active" || st === "paid") && !locked;
  }, [serverBooking, locked]);

  const startFromServerIfNeeded = React.useCallback(async () => {
    if (!serverBooking) return;
    if (serverBooking.status === "active" && serverBooking.start_at) return;

    try {
      const res = await axios.post(
        `${API}/booth/start`,
        { booking_id: serverBooking.id },
        { headers: getAuthHeaders() }
      );
      setServerBooking(res.data);
      window.localStorage.setItem(
        "photobooth_active_booking_server",
        JSON.stringify(res.data)
      );
      toast({ title: "Sesi dimulai" });
    } catch (e) {
      toast({
        title: "Tidak bisa mulai sesi",
        description:
          e?.response?.data?.detail ||
          "Pastikan operator login dan booking sudah PAID.",
        variant: "destructive",
      });
    }
  }, [serverBooking]);

  const formatTimer = (ms) => {
    if (ms === null) return null;
    const s = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, "0")}`;
  };

  const gateMessage = (() => {
    if (!serverBooking) {
      return {
        title: "Booth memerlukan Booking",
        desc: "Buat booking terlebih dulu, lalu operator mulai sesi dari halaman /operator.",
      };
    }
    if (locked) {
      return {
        title: "Sesi berakhir",
        desc: "Waktu sesi habis (termasuk grace 10 detik). Silakan booking ulang.",
      };
    }
    if (serverBooking.status === "pending_payment") {
      return {
        title: "Menunggu pembayaran",
        desc: "Operator perlu tandai LUNAS (offline) dulu.",
      };
    }
    return null;
  })();


  const bookingInfo = React.useMemo(() => {
    const b = serverBooking;
    if (!b) return null;
    return {
      name: b.name,
      email: b.email,
      whatsapp: b.whatsapp,
      status: b.status,
      printCopies: b.print_copies ?? b.printCopies ?? 1,
      expiresAt: b.expires_at || b.expiresAt || null,
    };
  }, [serverBooking]);

  React.useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const res = await fetch(config.frames.manifestUrl, { cache: "no-store" });
        const json = await res.json();
        const baseFrames = (json.frames || []).map((f) => ({
          id: `m:${f.id}`,
          name: f.name,
          src: f.src,
          source: "manifest",
        }));

        const userFrames = loadUserFrames().map((f) => ({
          ...f,
          id: `u:${f.id}`,
          source: "user",
        }));

        if (!cancelled) {
          const all = [...userFrames, ...baseFrames];
          setFrames(all);
          setSelectedFrameId(all[0]?.id || null);
        }
      } catch (e) {
        // fallback
        const userFrames = loadUserFrames().map((f) => ({
          ...f,
          id: `u:${f.id}`,
          source: "user",
        }));
        if (!cancelled) {
          setFrames(userFrames);
          setSelectedFrameId(userFrames[0]?.id || null);
        }
      }
    }

    boot();
    return () => {
      cancelled = true;
    };
  }, [config.frames.manifestUrl]);

  const selectedFrame = React.useMemo(
    () => frames.find((f) => f.id === selectedFrameId) || null,
    [frames, selectedFrameId]
  );

  const startCamera = React.useCallback(async () => {
    setCameraError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (e) {
      setCameraError(
        "Tidak bisa mengakses kamera. Pastikan izin kamera diberikan, dan gunakan HTTPS jika diperlukan."
      );
    }
  }, []);

  const stopCamera = React.useCallback(() => {
    const v = videoRef.current;
    if (!v || !v.srcObject) return;
    const tracks = v.srcObject.getTracks();
    tracks.forEach((t) => t.stop());
    v.srcObject = null;
  }, []);

  React.useEffect(() => {
    if (step === "capture") startCamera();
    return () => {
      stopCamera();
    };
  }, [step, startCamera, stopCamera]);

  const takeSnapshot = React.useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return null;

    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;

    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext("2d");
    // Mirror selfie
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, w, h);
    ctx.restore();

    return canvas.toDataURL("image/jpeg", 0.9);
  }, []);

  const runCountdown = async (sec) => {
    setCountdown(sec);
    for (let t = sec; t >= 1; t--) {
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 900));
      setCountdown(t - 1);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps

  const compose = React.useCallback(
    async ({ captures: cap, frameSrc, layout: lay }) => {
      const outW = config.output.width;
      const outH = config.output.height;

      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");

      // background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outW, outH);

      // photo placements
      const margin = 90;
      const gap = 40;

      const placements = (() => {
        if (lay === "single") {
          return [{ x: margin, y: 280, w: outW - margin * 2, h: outH - 380 }];
        }
        if (lay === "strip2") {
          const w = outW - margin * 2;
          const h = (outH - 360 - gap) / 2;
          return [
            { x: margin, y: 260, w, h },
            { x: margin, y: 260 + h + gap, w, h },
          ];
        }
        // grid4
        const w = (outW - margin * 2 - gap) / 2;
        const h = (outH - 360 - gap) / 2;
        return [
          { x: margin, y: 260, w, h },
          { x: margin + w + gap, y: 260, w, h },
          { x: margin, y: 260 + h + gap, w, h },
          { x: margin + w + gap, y: 260 + h + gap, w, h },
        ];
      })();

      for (let i = 0; i < Math.min(cap.length, placements.length); i++) {
        // eslint-disable-next-line no-await-in-loop
        const img = await loadImage(cap[i]);
        const p = placements[i];

        // cover crop
        const imgAR = img.width / img.height;
        const boxAR = p.w / p.h;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (imgAR > boxAR) {
          // wider
          sh = img.height;
          sw = sh * boxAR;
          sx = (img.width - sw) / 2;
        } else {
          // taller
          sw = img.width;
          sh = sw / boxAR;
          sy = (img.height - sh) / 2;
        }

        ctx.drawImage(img, sx, sy, sw, sh, p.x, p.y, p.w, p.h);
      }

      // Frame overlay on top
      if (frameSrc) {
        const frameImg = await loadImage(frameSrc);
        ctx.drawImage(frameImg, 0, 0, outW, outH);
      }

      return canvas.toDataURL("image/jpeg", 0.9);
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps

    [config.output.height, config.output.width, config.output.width, config.output.height, config.output]
  );

  const onStartCapture = async () => {
    if (!selectedFrame) {
      toast({ title: "Pilih frame dulu" });
      return;
    }

    // If booking exists, ensure session started (timer begins since booth opened)
    if (serverBooking) {
      await startFromServerIfNeeded();
      // If still not active, block capture
      const b = serverBooking;
      const ok = b && (b.status === "active" || b.status === "paid") && !locked;
      if (!ok) {
        toast({
          title: "Sesi belum aktif",
          description: "Operator perlu tandai PAID lalu mulai sesi.",
          variant: "destructive",
        });
        return;
      }
    }

    if (!canUseBooth) {
      toast({
        title: "Waktu sesi habis",
        description: "Sesi sudah berakhir (grace 10 detik).",
        variant: "destructive",
      });
      return;
    }

    setCaptures([]);
    setOutput(null);
    setStep("capture");
  };

  const onCaptureSequence = async () => {
    if (!canUseBooth) {
      toast({
        title: "Sesi terkunci",
        description: "Waktu sudah habis. Silakan buat booking baru.",
        variant: "destructive",
      });
      return;
    }

    setBusy(true);
    try {
      const required = clamp(shots, 1, layout === "single" ? 1 : layout === "strip2" ? 2 : 4);
      const cap = [];

      for (let i = 0; i < required; i++) {
        // eslint-disable-next-line no-await-in-loop
        await runCountdown(config.capture.countdownSeconds);
        const snap = takeSnapshot();
        if (snap) cap.push(snap);
        // eslint-disable-next-line no-await-in-loop
        await new Promise((r) => setTimeout(r, 350));
      }

      setCaptures(cap);

      const composite = await compose({
        captures: cap,
        frameSrc: selectedFrame?.src,
        layout,
      });

      setOutput(composite);
      setStep("preview");

      // Store mock session
      const session = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        label: `Session ${new Date().toLocaleTimeString("id-ID")}`,
        layout,
        shots: cap.length,
        frameName: selectedFrame?.name || "-",
        preview: composite,
        output: composite,
      };

      const existing = loadSessions();
      storeSessions([session, ...existing].slice(0, 30));

      toast({
        title: "Sesi tersimpan",
        description: "Hasil foto tersimpan (MOCK) dan bisa dilihat di halaman Operator.",
      });
    } catch (e) {
      toast({
        title: "Gagal mengambil foto",
        description: "Coba refresh dan pastikan izin kamera aktif.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const addFrameFromUpload = async (file) => {
    try {
      const src = await dataUrlFromFile(file);
      const frame = {
        id: crypto.randomUUID(),
        name: file.name.replace(/\.[^.]+$/, ""),
        src,
      };
      const next = [frame, ...loadUserFrames()].slice(0, 20);
      storeUserFrames(next);
      setFrames((prev) => [{ ...frame, id: `u:${frame.id}`, source: "user" }, ...prev]);
      setSelectedFrameId(`u:${frame.id}`);
      toast({ title: "Frame ditambahkan", description: "Frame tersimpan di browser (MOCK)." });
    } catch {
      toast({ title: "Upload gagal", variant: "destructive" });
    }
  };

  const heroStyle = {
    backgroundColor: "#CFE9FF",
    backgroundImage:
      "radial-gradient(rgba(255,255,255,0.85) 1.5px, transparent 1.5px)",
    backgroundSize: "28px 28px",
  };

  return (
    <div>
      <section className="w-full" style={heroStyle}>
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 pb-10 pt-10 lg:grid-cols-2">
          <div className="pt-6">
            <div className="text-[52px] font-black leading-[0.95] tracking-tight text-neutral-900 sm:text-[72px]">
              Self
              <br />
              Photobooth
            </div>
            <div className="mt-3 text-base font-semibold text-neutral-800">
              Flow: pilih frame → foto (multi-shot) → preview → download / print.
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Chip checked>Tools Photobooth</Chip>
              <Chip checked>Pembayaran Offline</Chip>
              <Chip checked>Pembayaran QRIS</Chip>
              <Chip checked>Web Booking</Chip>
            </div>

            <div className="mt-6 text-sm text-neutral-700">
              Catatan: pembayaraan QRIS & booking akan dibuat benar-benar fungsional
              setelah backend & integrasi Duitku ditambahkan.
            </div>

            {serverBooking ? (
              <div className="mt-5 rounded-2xl border border-neutral-200 bg-white/70 p-4 text-sm">
                <div className="font-semibold text-neutral-900">Booking aktif</div>
                <div className="mt-1 text-muted-foreground">
                  {bookingInfo?.name} • {bookingInfo?.whatsapp}
                </div>
                <div className="mt-2 text-muted-foreground">
                  Status: <b>{bookingInfo?.status}</b>
                  {timeLeftMs !== null ? (
                    <>
                      {" "}• Sisa waktu: <b>{formatTimer(timeLeftMs)}</b>
                      {timeLeftMs <= 0 && graceMs > 0 ? (
                        <> (grace {Math.ceil((10000 - graceMs) / 1000)}s)</>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-neutral-200 bg-white/70 p-4 text-sm">
                <div className="font-semibold text-neutral-900">Booth terkunci</div>
                <div className="mt-1 text-muted-foreground">
                  Anda harus membuat booking dulu di <b>/booking</b>, lalu operator mulai sesi dari <b>/operator</b>.
                </div>
              </div>
            )}

          </div>

          <div className="flex items-center justify-start lg:justify-end">
            <Card className="w-full max-w-xl border-neutral-200 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg">Kiosk Controls</CardTitle>
                <div className="text-sm text-muted-foreground">
                  Jalankan di tablet/layar sentuh. Akses Operator di <b>{config.routes.operatorPath}</b>.
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>

                {gateMessage ? (
                  <div className="rounded-2xl border border-neutral-200 bg-muted/40 p-4 text-sm">
                    <div className="font-semibold text-neutral-900">{gateMessage.title}</div>
                    <div className="mt-1 text-muted-foreground">{gateMessage.desc}</div>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <Button
                        variant="outline"
                        className="rounded-full"
                        onClick={() => (window.location.href = "/booking")}
                      >
                        Ke Booking
                      </Button>
                      <Button
                        variant="outline"
                        className="rounded-full"
                        onClick={() => (window.location.href = config.routes.operatorPath)}
                      >
                        Ke Operator
                      </Button>
                    </div>
                  </div>
                ) : null}

                    <div className="mb-1 text-sm font-medium">Layout</div>
                    <Tabs value={layout} onValueChange={setLayout}>
                      <TabsList className="grid w-full grid-cols-3">
                        <TabsTrigger value="single">1</TabsTrigger>
                        <TabsTrigger value="strip2">2</TabsTrigger>
                        <TabsTrigger value="grid4">4</TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>

                  <div>
                    <div className="mb-1 text-sm font-medium">Jumlah Jepret</div>
                    <Input
                      type="number"
                      min={1}
                      max={layout === "single" ? 1 : layout === "strip2" ? 2 : 4}
                      value={shots}
                      onChange={(e) => setShots(Number(e.target.value || 1))}
                    />
                    <div className="mt-1 text-xs text-muted-foreground">
                      Maks: {layout === "single" ? 1 : layout === "strip2" ? 2 : 4}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <div className="text-sm font-medium">Frame</div>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#2F6FE0]">
                      <Upload className="h-4 w-4" />
                      Upload
                      <input
                        type="file"
                        accept="image/png,image/svg+xml"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) addFrameFromUpload(f);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>

                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {frames.length === 0 ? (
                      <div className="text-sm text-muted-foreground">
                        Tidak ada frame. Tambahkan via folder /public/frames atau Upload.
                      </div>
                    ) : null}
                    {frames.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`min-w-[210px] rounded-xl border p-3 text-left transition-colors duration-200 ${
                          f.id === selectedFrameId
                            ? "border-[#3B82F6] bg-[#EAF4FF]"
                            : "border-neutral-200 bg-white hover:bg-neutral-50"
                        }`}
                        onClick={() => setSelectedFrameId(f.id)}
                      >
                        <div className="text-sm font-bold text-neutral-900">{f.name}</div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {f.source === "user" ? "Frame Anda (browser)" : "Manifest"}
                        </div>
                      </button>
                    ))}
                  </div>

                  {selectedFrame ? (
                    <div className="mt-3 rounded-xl border bg-white p-2">
                      <div className="aspect-[2/3] w-full overflow-hidden rounded-lg bg-muted">
                        <img
                          src={selectedFrame.src}
                          alt={selectedFrame.name}
                          className="h-full w-full object-contain"
                        />
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    className="w-full rounded-full bg-[#3B82F6] text-white hover:bg-[#2F6FE0]"
                    onClick={onStartCapture}
                  >
                    <Camera className="mr-2 h-4 w-4" />
                    Mulai
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full rounded-full"
                    onClick={() => {
                      setCaptures([]);
                      setOutput(null);
                      setStep("frame");
                    }}
                  >
                    <RefreshCcw className="mr-2 h-4 w-4" />
                    Reset
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="w-full bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <Tabs value={step} onValueChange={(v) => setStep(v)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="frame">1. Frame</TabsTrigger>
              <TabsTrigger value="capture">2. Kamera</TabsTrigger>
              <TabsTrigger value="preview">3. Hasil</TabsTrigger>
            </TabsList>

            <TabsContent value="frame" className="mt-6">
              <Card className="border-neutral-200">
                <CardContent className="p-6 text-sm text-muted-foreground">
                  Pilih frame di atas lalu klik <b>Mulai</b>.
                  <div className="mt-3">
                    Untuk menambahkan frame dari Photoshop:
                    <ol className="mt-2 list-decimal pl-5">
                      <li>Export sebagai PNG transparan (atau SVG).</li>
                      <li>Taruh file di <b>frontend/public/frames</b>.</li>
                      <li>Tambahkan entry di <b>/frames/manifest.json</b>.</li>
                    </ol>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="capture" className="mt-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                <Card className="border-neutral-200 overflow-hidden">
                  <div className="relative bg-black">
                    <video
                      ref={videoRef}
                      className="h-[520px] w-full object-cover"
                      playsInline
                      muted
                      autoPlay
                    />

                    {selectedFrame ? (
                      <img
                        src={selectedFrame.src}
                        alt="frame overlay"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
                      />
                    ) : null}

                    {countdown > 0 ? (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="rounded-full bg-white/90 px-10 py-6 text-5xl font-black text-neutral-900 shadow-lg">
                          {countdown}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </Card>

                <Card className="border-neutral-200">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Ambil Foto</CardTitle>
                    <div className="text-sm text-muted-foreground">
                      {cameraError ? cameraError : "Tekan tombol untuk mulai sequence."}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button
                      className="w-full rounded-full bg-[#3B82F6] text-white hover:bg-[#2F6FE0]"
                      onClick={onCaptureSequence}
                      disabled={busy || !!cameraError}
                    >
                      {busy ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Memproses...
                        </>
                      ) : (
                        <>
                          <Camera className="mr-2 h-4 w-4" />
                          Mulai Jepret ({clamp(shots, 1, layout === "single" ? 1 : layout === "strip2" ? 2 : 4)})
                        </>
                      )}
                    </Button>

                    <Button
                      variant="outline"
                      className="w-full rounded-full"
                      onClick={() => {
                        setStep("frame");
                      }}
                    >
                      Kembali
                    </Button>

                    {captures.length ? (
                      <div>
                        <div className="mb-2 text-sm font-semibold">Preview Jepretan</div>
                        <div className="grid grid-cols-2 gap-2">
                          {captures.map((c, idx) => (
                            <img
                              key={idx}
                              src={c}
                              alt={`cap-${idx}`}
                              className="h-24 w-full rounded-md border object-cover"
                            />
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              </div>

              <canvas ref={canvasRef} className="hidden" />
            </TabsContent>

            <TabsContent value="preview" className="mt-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                <Card className="border-neutral-200">
                  <CardContent className="p-4">
                    {output ? (
                      <img
                        src={output}
                        alt="output"
                        className="w-full rounded-xl border"
                      />
                    ) : (
                      <div className="rounded-xl border bg-muted p-8 text-center text-sm text-muted-foreground">
                        Belum ada hasil. Ambil foto dulu.
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-neutral-200">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Aksi</CardTitle>
                    <div className="text-sm text-muted-foreground">
                      Download atau langsung print dari perangkat.
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <Button
                      className="w-full rounded-full bg-[#3B82F6] text-white hover:bg-[#2F6FE0]"
                      onClick={() => {
                        if (!output) return;
                        printImageCopies(output, bookingInfo?.printCopies || 1);
                      }}
                      disabled={!output}
                    >
                      <Printer className="mr-2 h-4 w-4" />
                      Print
                    </Button>

                    <Button
                      variant="outline"
                      className="w-full rounded-full"
                      onClick={() => {
                        if (!output) return;
                        downloadDataUrl(output, `photobooth-${Date.now()}.jpg`);
                      }}
                      disabled={!output}
                    >
                      <Download className="mr-2 h-4 w-4" />
                      Download
                    </Button>

                    <Button
                      variant="outline"
                      className="w-full rounded-full"
                      onClick={() => {
                        setCaptures([]);
                        setOutput(null);
                        setStep("frame");
                      }}
                    >
                      <RefreshCcw className="mr-2 h-4 w-4" />
                      Sesi Baru
                    </Button>

                    <div className="pt-2 text-xs text-muted-foreground">
                      Penyimpanan sesi saat ini masih <b>MOCK</b> (localStorage). Pada tahap backend nanti,
                      sesi & booking akan tersimpan di MongoDB.
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </section>
    </div>
  );
}