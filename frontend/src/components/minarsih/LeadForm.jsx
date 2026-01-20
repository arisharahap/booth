import React from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MessageCircle, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";

import { buildWhatsAppLink } from "@/mock/mock";

const schema = z.object({
  name: z.string().min(2, "Nama minimal 2 karakter"),
  whatsapp: z
    .string()
    .min(8, "Nomor WhatsApp tidak valid")
    .regex(/^[0-9+ ]+$/, "Gunakan angka (boleh + dan spasi)"),
  email: z.string().email("Email tidak valid").optional().or(z.literal("")),
  needs: z.string().min(5, "Ceritakan kebutuhan minimal 5 karakter"),
  budget: z.string().optional().or(z.literal("")),
});

function normalizeToDigits(s) {
  return (s || "").replace(/[^0-9]/g, "");
}

export default function LeadForm({ whatsappNumberE164, productTitle }) {
  const storageKey = "minarsih_lead_draft";

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: (() => {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) return { name: "", whatsapp: "", email: "", needs: "", budget: "" };
        return JSON.parse(raw);
      } catch {
        return { name: "", whatsapp: "", email: "", needs: "", budget: "" };
      }
    })(),
  });

  const values = form.watch();

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(values));
      } catch {
        // ignore
      }
    }, 200);

    return () => window.clearTimeout(id);
  }, [values]);

  const buildMessage = (v) => {
    const lines = [
      `Halo Minarsih TECH, saya ingin konsultasi untuk: ${productTitle}`,
      "",
      `Nama: ${v.name}`,
      `WhatsApp: ${v.whatsapp}`,
      v.email ? `Email: ${v.email}` : null,
      v.budget ? `Budget: ${v.budget}` : null,
      "",
      `Kebutuhan: ${v.needs}`,
    ].filter(Boolean);

    return lines.join("\n");
  };

  const onSubmit = async (v) => {
    // FRONTEND-ONLY MOCK: we store the lead locally. Later this becomes an API call.
    const lead = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      productTitle,
      ...v,
      whatsappDigits: normalizeToDigits(v.whatsapp),
    };

    const existing = (() => {
      try {
        return JSON.parse(window.localStorage.getItem("minarsih_leads") || "[]");
      } catch {
        return [];
      }
    })();

    window.localStorage.setItem("minarsih_leads", JSON.stringify([lead, ...existing]));

    toast({
      title: "Terkirim (draft disimpan)",
      description:
        "Data Anda tersimpan di browser. WhatsApp akan terbuka dengan pesan yang sudah terisi.",
    });

    const waLink = buildWhatsAppLink({
      phoneE164: whatsappNumberE164,
      message: buildMessage(v),
    });

    window.open(waLink, "_blank", "noopener,noreferrer");
  };

  const quickWhatsApp = () => {
    const v = form.getValues();
    const waLink = buildWhatsAppLink({
      phoneE164: whatsappNumberE164,
      message: buildMessage(v),
    });
    window.open(waLink, "_blank", "noopener,noreferrer");
  };

  return (
    <Card className="border-neutral-200 shadow-sm">
      <CardHeader>
        <CardTitle className="text-xl">Konsultasi & Pemesanan</CardTitle>
        <div className="text-sm text-muted-foreground">
          Isi form singkat, lalu kami arahkan ke WhatsApp dengan format pesan yang rapi.
        </div>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Nama</label>
              <Input placeholder="Nama Anda" {...form.register("name")} />
              {form.formState.errors.name ? (
                <div className="mt-1 text-xs text-destructive">
                  {form.formState.errors.name.message}
                </div>
              ) : null}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">WhatsApp</label>
              <Input placeholder="contoh: 08xxxx / +62xxxx" {...form.register("whatsapp")} />
              {form.formState.errors.whatsapp ? (
                <div className="mt-1 text-xs text-destructive">
                  {form.formState.errors.whatsapp.message}
                </div>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Email (opsional)</label>
              <Input placeholder="nama@email.com" {...form.register("email")} />
              {form.formState.errors.email ? (
                <div className="mt-1 text-xs text-destructive">
                  {form.formState.errors.email.message}
                </div>
              ) : null}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Budget (opsional)</label>
              <Input placeholder="contoh: 2-5 juta" {...form.register("budget")} />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Kebutuhan</label>
            <Textarea
              placeholder="Ceritakan kebutuhan Anda (contoh: photobooth untuk event, butuh booking + pembayaran QRIS, dll)"
              rows={5}
              {...form.register("needs")}
            />
            {form.formState.errors.needs ? (
              <div className="mt-1 text-xs text-destructive">
                {form.formState.errors.needs.message}
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={quickWhatsApp}
            >
              <MessageCircle className="mr-2 h-4 w-4" />
              Buka WhatsApp
            </Button>

            <Button type="submit" className="rounded-full bg-[#3B82F6] text-white hover:bg-[#2F6FE0]">
              <Send className="mr-2 h-4 w-4" />
              Kirim Pesan
            </Button>
          </div>

          <div className="text-xs text-muted-foreground">
            Catatan: Pada versi ini, penyimpanan lead masih <b>MOCK</b> (tersimpan di browser). Backend akan ditambahkan setelah UI disetujui.
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
