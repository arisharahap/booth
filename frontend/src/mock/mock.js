// MOCK DATA for Minarsih Product Detail clone (Paket 3)
import { defaultThemes, frameMetaById } from "@/mock/mockFrames";


// NOTE: This is MOCKED for now. Later we will replace with backend APIs.

export const mockSite = {
  brand: {
    name: "Minarsih TECH",
    whatsappNumberE164: "6285117122643",
    email: "cs@minarsih.com",
  },
  languages: [
    { code: "id", label: "Indonesia", flag: "https://flagcdn.com/w40/id.png", href: "#" },
    { code: "en", label: "English", flag: "https://flagcdn.com/w40/us.png", href: "#" },
    { code: "zh-CN", label: "Mandarin", flag: "https://flagcdn.com/w40/cn.png", href: "#" },
    { code: "ja", label: "Japan", flag: "https://flagcdn.com/w40/jp.png", href: "#" },
    { code: "ko", label: "Korea", flag: "https://flagcdn.com/w40/kr.png", href: "#" },
    { code: "ar", label: "Arabic", flag: "https://flagcdn.com/w40/sa.png", href: "#" },
    { code: "ms", label: "Malaysia", flag: "https://flagcdn.com/w40/my.png", href: "#" },
  ],
  nav: {
    items: [
      { label: "BERANDA", href: "#" },
      { label: "ARTIKEL", href: "#" },
      { label: "TENTANG", href: "#" },
      { label: "PRODUK", href: "#produk", active: true },
      { label: "PORTFOLIO", href: "#" },
      { label: "BRIEF", href: "#" },
      { label: "INTERNSHIP", href: "#" },
    ],
    actions: [
      { label: "Login", href: "#" },
      { label: "Register", href: "#" },
    ],
  },
  product: {
    titleHeroLeftTop: "Photobooth",
    titleHeroLeftBottom: "Paket 3",
    heroBadges: [
      "Tools Photobooth",
      "Pembayaran Offline",
      "Pembayaran QRIS",
      "Web Booking",
    ],
    metaTitle: "Website Photobooth - Website Photobooth - Paket 3",
    publishedLabel: "Kunjungi Produk Website Photobooth | 09 Juli 2025",
    categoryPill: "WEBSITE",
    intro: "Harga dapat di sesuaikan dengan dengan kebutuhan dan budget Anda!",
    featureBlocks: [
      {
        title: "Desain Website Bisa Disesuaikan dengan Brand Kamu!",
        body: "Website ini bisa disesuaikan tampilannya dengan branding kamu, kamu juga bisa memilih tema tampilan yang kami sediakan.",
      },
      {
        title: "Website Photobooth Paket 3 (+ Payment Gateway & Web Booking)",
        body: "Untuk paket ini sudah bisa self service, dengan tambahan fitur booking, bisa bayar langsung di lokasi lewat QRIS, bisa bayar lewat operator, atau bayar saat booking di website.",
      },
    ],
    payment: {
      title: "Payment gateway menggunakan duitku.com",
    },
    whatIs: {
      title: "Apa itu website photobooth?",
      body: "Website photobooth adalah alat photobooth berbasis browser yang bisa langsung digunakan tanpa perlu instalasi. Cukup buka link di perangkat layar sentuh, sambungkan ke kamera & printer photobooth siap dipakai.",
    },
    booking: {
      title: "Website Untuk Booking :",
      items: [
        "Halaman Login Web Booking & Daftar Akun Untuk Booking Photobooth",
        "Tampilan Beranda — berisi perkenalan brand, daftar layanan, cerita brand, katalog desain frame, dan FAQ.",
        "Halaman Pricing — user bisa lihat produk dan langsung booking tanggalnya.",
        "Halaman Booking — pilih tanggal & jam, isi data, lalu lanjut pembayaran / konfirmasi.",
      ],
    },
  },
  similarProducts: {
    title: "Lihat Produk Serupa",
    items: [
      {
        title: "Newspaper Photobooth - Paket 5",
        subtitle: "Website Photobooth",
        badge: "Website Photobooth",
      },
      {
        title: "Website Photobooth - Paket 4",
        subtitle: "Website Photobooth",
        badge: "Website Photobooth",
      },
      {
        title: "Website Photobooth - Paket 1",
        subtitle: "Website Photobooth",
        badge: "Website Photobooth",
      },
    ],
  },
};

export function buildWhatsAppLink({ phoneE164, message }) {
  const encoded = encodeURIComponent(message || "");
  return `https://wa.me/${phoneE164}?text=${encoded}`;
}


// Photobooth app config (MOCK)
export const mockBooth = {
  routes: {
    kioskPath: "/booth",
    operatorPath: "/operator",
  },
  frames: {
    manifestUrl: "/frames/manifest.json",
  },
  capture: {
    countdownSeconds: 3,
  },
  output: {
    // 2:3 ratio, good for photobooth print
    width: 1200,
    height: 1800,
  },
};

// Booking config (MOCK)
export const mockBooking = {
  packages: [
    { id: "p3", label: "Paket 3 Menit — Rp 25.000", durationMinutes: 3, price: 25000 },
    { id: "p5", label: "Paket 5 Menit — Rp 30.000", durationMinutes: 5, price: 30000 },
  ],
  rules: {
    expiresSameDay: true,
    maxPrintCopies: 10,

// Frame gallery (MOCK)
export const mockFrames = {
  themes: defaultThemes,
  frames: [], // will be hydrated from /public/frames/manifest.json at runtime
};

export async function loadFrameGallery(manifestUrl) {
  const res = await fetch(manifestUrl, { cache: "no-store" });
  const json = await res.json();
  const frames = (json.frames || []).map((f) => {
    const meta = frameMetaById[f.id] || { tags: ["Elegant"], description: "Frame event" };
    return {
      id: f.id,
      name: f.name,
      src: f.src,
      tags: meta.tags,
      description: meta.description,
    };
  });

  // add any meta-only frames if needed later
  return {
    themes: defaultThemes,
    frames,
  };
}

  },
};
