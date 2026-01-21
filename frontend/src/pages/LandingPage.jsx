import React from "react";
import axios from "axios";
import { ArrowRight, Camera, ShieldCheck } from "lucide-react";

import TopLanguageBar from "@/components/minarsih/TopLanguageBar";
import Navbar from "@/components/minarsih/Navbar";
import { useLanguage } from "@/i18n/LanguageProvider";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

import FrameGallery from "@/components/frames/FrameGallery";

import { mockBooth, mockSite } from "@/mock/mock";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function LandingPage() {
  const { t } = useLanguage();
  const [gallery, setGallery] = React.useState({ themes: [], frames: [] });

  React.useEffect(() => {
    let cancelled = false;

    // Prefer server frames
    axios
      .get(`${API}/frames`)
      .then((res) => {
        if (cancelled) return;
        const data = Array.isArray(res.data) ? res.data : [];
        const frames = data
          .filter((f) => f.active)
          .map((f) => ({
            id: f.id,
            name: f.name,
            src: f.urls?.r4 || f.urls?.original,
            tags: f.tags || [],
            description: "",
          }))
          .filter((f) => !!f.src);

        const themes = Array.from(
          new Set(frames.flatMap((f) => f.tags || []).filter(Boolean))
        );

        setGallery({ themes, frames });
      })
      .catch(() => {
        // Fallback to mock manifest if server has no frames
        setGallery({ themes: [], frames: [] });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const heroStyle = {
    backgroundColor: "#F5F1EA",
    backgroundImage:
      "radial-gradient(rgba(0,0,0,0.06) 1.2px, transparent 1.2px)",
    backgroundSize: "30px 30px",
  };

  return (
    <div className="min-h-screen bg-white">
      <TopLanguageBar />
      <Navbar nav={mockSite.nav} />

      <section className="w-full" style={heroStyle}>
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 pb-14 pt-14 lg:grid-cols-2 lg:pb-20">
          <div className="pt-3">
            <div className="text-[52px] font-black leading-[0.95] tracking-tight text-neutral-900 sm:text-[72px]">
              {t("landing_title").split(" ")[0]}
              <br />
              {t("landing_title").split(" ").slice(1).join(" ")}
            </div>
            <div className="mt-4 max-w-xl text-base leading-7 text-neutral-700">
              {t("landing_subtitle")}
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button
                className="rounded-full bg-neutral-900 text-white hover:bg-neutral-800"
                onClick={() => (window.location.href = "/booking")}
              >
                {t("cta_booking")} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                className="rounded-full"
                onClick={() => (window.location.href = "/operator")}
              >
                Operator <Camera className="ml-2 h-4 w-4" />
              </Button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Card className="border-neutral-200 bg-white/80">
                <CardContent className="flex items-start gap-3 p-4">
                  <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-neutral-900">
                    <ShieldCheck className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Operator Mode</div>
                    <div className="mt-1 text-sm text-muted-foreground">
                      Akses admin/operator dilindungi PIN.
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-neutral-200 bg-white/80">
                <CardContent className="flex items-start gap-3 p-4">
                  <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-neutral-900">
                    <Camera className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Multi-shot</div>
                    <div className="mt-1 text-sm text-muted-foreground">
                      1 / 2 / 4 foto per sesi + frame overlay.
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="mt-6 text-xs text-muted-foreground">
              Catatan: Saat ini galeri masih <b>MOCK</b> (manifest). Setelah fitur Admin Upload diaktifkan penuh,
              frame akan diambil dari server.
            </div>
          </div>

          <div className="flex items-center justify-start lg:justify-end">
            <div className="w-full max-w-xl">
              <div className="rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm">
                <div className="text-sm font-semibold">Preview Frame Pilihan</div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {(gallery.frames || []).slice(0, 2).map((f) => (
                    <div key={f.id} className="rounded-2xl border bg-white p-2">
                      <div className="aspect-[2/3] overflow-hidden rounded-xl bg-muted">
                        <img src={f.src} alt={f.name} className="h-full w-full object-contain" />
                      </div>
                      <div className="mt-2 text-xs font-bold text-neutral-900">{f.name}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {(f.tags || ["Tema"])[0]}
                      </div>
                    </div>
                  ))}
                  {(gallery.frames || []).length === 0 ? (
                    <div className="col-span-2 rounded-2xl border bg-muted/30 p-4 text-sm text-muted-foreground">
                      Tambahkan frame di <b>public/frames/manifest.json</b>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <FrameGallery
        frames={gallery.frames}
        themes={gallery.themes}
        onUseForBooking={(frame) => {
          try {
            window.localStorage.setItem("photobooth_preselected_frame", frame.id);
          } catch {
            // ignore
          }
          window.location.href = "/booking";
        }}
      />

      <footer className="border-t bg-white py-10">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-sm font-semibold text-neutral-900">Self Photobooth</div>
          <div className="mt-2 text-sm text-muted-foreground">
            MVP — backend & integrasi pembayaran akan ditambahkan setelah UI disetujui.
          </div>
        </div>
      </footer>
    </div>
  );
}
