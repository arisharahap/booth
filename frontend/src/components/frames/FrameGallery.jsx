import React from "react";
import { Check, Sparkles } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageProvider";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

function FramePreviewDialog({ open, onOpenChange, frame, onUseForBooking }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" /> {frame?.name || "Frame"}
          </DialogTitle>
          <DialogDescription>
            Preview frame tersedia untuk ukuran 2R (750×1050) dan 4R (1200×1800).
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-2xl border bg-white p-3">
            <div className="aspect-[2/3] overflow-hidden rounded-xl bg-muted">
              {frame?.src ? (
                <img
                  src={frame.src}
                  alt={frame.name}
                  className="h-full w-full object-contain"
                />
              ) : null}
            </div>
          </div>

          <div className="space-y-3">
            <div className="rounded-2xl border bg-white p-4">
              <div className="text-sm text-muted-foreground">Kategori</div>
              <div className="mt-1 flex flex-wrap gap-2">
                {(frame?.tags || []).map((t) => (
                  <Badge
                    key={t}
                    className="rounded-full bg-neutral-900 text-white hover:bg-neutral-900"
                  >
                    {t}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border bg-white p-4">
              <div className="text-sm text-muted-foreground">Deskripsi</div>
              <div className="mt-1 text-sm text-neutral-800">
                {frame?.description || "—"}
              </div>
            </div>

            <Button
              className="w-full rounded-full bg-[#111111] text-white hover:bg-[#232323]"
              onClick={() => {
                if (!frame) return;
                onUseForBooking(frame);
              }}
            >
              <Check className="mr-2 h-4 w-4" /> Pakai untuk Booking
            </Button>

            <Button
              variant="outline"
              className="w-full rounded-full"
              onClick={() => onOpenChange(false)}
            >
              Tutup
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function FrameGallery({ frames, themes, onUseForBooking }) {
  const { t } = useLanguage();
  const [selectedTheme, setSelectedTheme] = React.useState("all");
  const [open, setOpen] = React.useState(false);
  const [activeFrame, setActiveFrame] = React.useState(null);

  const filtered = React.useMemo(() => {
    if (selectedTheme === "all") return frames;
    return frames.filter((f) => (f.tags || []).includes(selectedTheme));
  }, [frames, selectedTheme]);

  return (
    <section className="w-full bg-white py-12">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-2xl font-extrabold tracking-tight">{t("section_gallery_title")}</div>
            <div className="mt-1 text-sm text-muted-foreground">
              {t("section_gallery_subtitle")}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors duration-200 ${
                selectedTheme === "all"
                  ? "border-neutral-900 bg-neutral-900 text-white"
                  : "border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50"
              }`}
              onClick={() => setSelectedTheme("all")}
            >
              Semua
            </button>
            {themes.map((t) => (
              <button
                key={t}
                type="button"
                className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors duration-200 ${
                  selectedTheme === t
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50"
                }`}
                onClick={() => setSelectedTheme(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((f) => (
            <Card
              key={f.id}
              className="group border-neutral-200 transition-shadow duration-200 hover:shadow-md"
            >
              <CardContent className="p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-neutral-900">{f.name}</div>
                  <Badge className="rounded-full bg-neutral-100 text-neutral-800 hover:bg-neutral-100">
                    {(f.tags || ["Tema"])[0]}
                  </Badge>
                </div>

                <div className="aspect-[2/3] overflow-hidden rounded-xl border bg-muted">
                  <img
                    src={f.src}
                    alt={f.name}
                    className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.01]"
                  />
                </div>

                <Button
                  variant="outline"
                  className="mt-4 w-full rounded-full"
                  onClick={() => {
                    setActiveFrame(f);
                    setOpen(true);
                  }}
                >
                  Preview
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <FramePreviewDialog
        open={open}
        onOpenChange={setOpen}
        frame={activeFrame}
        onUseForBooking={(f) => {
          onUseForBooking?.(f);
          setOpen(false);
        }}
      />
    </section>
  );
}

export default FrameGallery;

