import React from "react";
import { Check } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import TopLanguageBar from "@/components/minarsih/TopLanguageBar";
import Navbar from "@/components/minarsih/Navbar";
import LeadForm from "@/components/minarsih/LeadForm";

import { mockSite, buildWhatsAppLink } from "@/mock/mock";

function Hero({ product, brand }) {
  const bgStyle = {
    backgroundColor: "#CFE9FF",
    backgroundImage:
      "radial-gradient(rgba(255,255,255,0.85) 1.5px, transparent 1.5px)",
    backgroundSize: "28px 28px",
  };

  return (
    <section className="w-full" style={bgStyle}>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 pb-14 pt-16 lg:grid-cols-2 lg:pb-20">
        <div className="pt-8">
          <div
            className="text-[64px] font-black leading-[0.95] tracking-tight text-neutral-900 sm:text-[84px]"
            style={{ letterSpacing: "-0.03em" }}
          >
            {product.titleHeroLeftTop}
          </div>
          <div
            className="mt-2 text-[64px] font-black leading-[0.95] tracking-tight text-[#3B82F6] sm:text-[84px]"
            style={{ letterSpacing: "-0.03em" }}
          >
            {product.titleHeroLeftBottom}
          </div>
        </div>

        <div className="flex items-center justify-start lg:justify-end">
          <div className="grid max-w-xl grid-cols-1 gap-5 sm:grid-cols-2">
            {product.heroBadges.map((t) => (
              <div
                key={t}
                className="flex items-center justify-between gap-3 rounded-full border-2 border-neutral-900 bg-[#CFE9FF]/50 px-6 py-4 shadow-[0_1px_0_rgba(0,0,0,0.10)]"
              >
                <div className="text-[18px] font-semibold text-neutral-900">
                  {t}
                </div>
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#64E1F5]">
                  <Check className="h-4 w-4 text-neutral-900" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* small brand bubble at bottom center */}
      <div className="relative">
        <div className="absolute left-1/2 top-[-28px] -translate-x-1/2">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-sm">
            <div className="text-center text-[10px] font-extrabold leading-[1.0] text-neutral-900">
              minarsih
              <br />
              place
            </div>
          </div>
        </div>
      </div>

      {/* floating chat bubble (bottom-right) */}
      <a
        href={buildWhatsAppLink({
          phoneE164: brand.whatsappNumberE164,
          message: `Halo Minarsih TECH, saya tertarik dengan ${product.metaTitle}.`,
        })}
        target="_blank"
        rel="noreferrer"
        className="fixed bottom-8 right-8 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#22C55E] shadow-lg"
        style={{ transition: "transform 180ms ease", willChange: "transform" }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "translateY(-2px)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "translateY(0)";
        }}
        aria-label="Chat WhatsApp"
      >
        <div className="h-6 w-6 rounded-full bg-white/90" />
      </a>

      {/* left bubbles (WA + Mail) */}
      <div className="fixed left-3 top-1/2 z-40 flex -translate-y-1/2 flex-col gap-3">
        <a
          className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-md"
          href={buildWhatsAppLink({
            phoneE164: brand.whatsappNumberE164,
            message: `Halo Minarsih TECH, saya ingin info ${product.metaTitle}.`,
          })}
          target="_blank"
          rel="noreferrer"
          aria-label="WhatsApp"
          title="WhatsApp"
        >
          <div className="h-6 w-6 rounded-full bg-[#00E676]" />
        </a>
        <a
          className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-md"
          href={`mailto:${brand.email}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Email"
          title="Mail"
        >
          <div className="h-6 w-6 rounded-full bg-[#9E1A79]" />
        </a>
      </div>
    </section>
  );
}

function SimilarProducts({ block }) {
  return (
    <section className="w-full bg-white py-12">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-5 text-lg font-bold text-neutral-900">{block.title}</div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {block.items.map((p) => (
            <Card
              key={p.title}
              className="border-neutral-200 transition-shadow duration-200 hover:shadow-md"
            >
              <CardContent className="p-5">
                <div className="mb-2">
                  <Badge className="rounded-full bg-[#EAF4FF] text-[#2F6FE0] hover:bg-[#EAF4FF]">
                    {p.badge}
                  </Badge>
                </div>
                <div className="text-base font-bold text-neutral-900">{p.title}</div>
                <div className="mt-1 text-sm text-muted-foreground">{p.subtitle}</div>
                <Button
                  variant="outline"
                  className="mt-4 w-full rounded-full"
                  onClick={() => {
                    // mimic navigation to another product
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  Lihat Selengkapnya
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function Content({ site }) {
  const { product, brand } = site;

  return (
    <section className="w-full bg-white" id="produk">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-12 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <div className="text-sm font-medium text-muted-foreground">
            {product.publishedLabel}
          </div>

          <div className="mt-2 text-3xl font-extrabold tracking-tight text-neutral-900">
            {product.metaTitle}
          </div>

          <div className="mt-4">
            <Badge className="rounded-full bg-neutral-900 px-3 py-1 text-white hover:bg-neutral-900">
              {product.categoryPill}
            </Badge>
          </div>

          <div className="mt-6 text-base font-semibold text-neutral-900">
            {product.intro}
          </div>

          <div className="mt-6 space-y-5">
            {product.featureBlocks.map((b) => (
              <div key={b.title} className="flex gap-4">
                <div className="mt-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#EAF4FF]">
                  <Check className="h-4 w-4 text-[#2F6FE0]" />
                </div>
                <div>
                  <div className="text-lg font-bold text-neutral-900">{b.title}</div>
                  <div className="mt-1 text-sm leading-6 text-neutral-700">
                    {b.body}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex gap-4">
            <div className="mt-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#FFF3E8]">
              <span className="text-sm font-bold text-[#B45309]">💳</span>
            </div>
            <div>
              <div className="text-lg font-bold text-neutral-900">
                {product.payment.title}
              </div>
            </div>
          </div>

          <div className="mt-10">
            <div className="text-xl font-extrabold text-neutral-900">
              {product.whatIs.title}
            </div>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-neutral-700">
              {product.whatIs.body}
            </p>
          </div>

          <div className="mt-10">
            <div className="text-xl font-extrabold text-neutral-900">
              {product.booking.title}
            </div>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-7 text-neutral-700">
              {product.booking.items.map((it, idx) => (
                <li key={idx}>{it}</li>
              ))}
            </ol>
          </div>
        </div>

        <div className="lg:pt-10">
          <div className="sticky top-6">
            <LeadForm
              whatsappNumberE164={brand.whatsappNumberE164}
              productTitle={product.metaTitle}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function ProductDetailPaket3() {
  return (
    <div className="min-h-screen bg-white">
      <TopLanguageBar languages={mockSite.languages} currentCode="id" />
      <Navbar nav={mockSite.nav} />
      <Hero product={mockSite.product} brand={mockSite.brand} />
      <Content site={mockSite} />
      <SimilarProducts block={mockSite.similarProducts} />

      <footer className="border-t bg-white py-10">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-sm font-semibold text-neutral-900">Minarsih TECH</div>
          <div className="mt-2 text-sm text-muted-foreground">
            Clone UI (1 halaman) — data konten saat ini masih <b>MOCK</b> untuk mempercepat prototyping.
          </div>
        </div>
      </footer>
    </div>
  );
}
