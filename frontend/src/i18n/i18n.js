export const SUPPORTED_LANGS = [
  { code: "id", label: "Indonesia", flag: "https://flagcdn.com/w40/id.png" },
  { code: "en", label: "English", flag: "https://flagcdn.com/w40/us.png" },
];

export const DEFAULT_LANG = "id";

// Minimal, high-impact translations for the MVP.
// Add keys here over time.
export const DICT = {
  id: {
    topbar_message: "We Use Language, Change Language Here",
    landing_title: "Self Photobooth",
    landing_subtitle:
      "Booking dulu (pilih paket 3/5 menit, pilih frame, jumlah copy print), lalu di booth tinggal foto.",
    cta_booking: "Mulai Booking",
    section_gallery_title: "Galeri Frame & Event",
    section_gallery_subtitle:
      "Pilih tema event, preview frame, lalu gunakan untuk booking.",
    kiosk_requires_booking_title: "Booth memerlukan Booking",
    kiosk_requires_booking_desc:
      "Buat booking terlebih dulu, lalu operator mulai sesi dari halaman operator.",
    go_booking: "Ke Booking",
    go_operator: "Ke Operator",
    admin_title: "Admin",
    admin_frames_tab: "Frames",
    admin_packages_tab: "Paket",
    admin_upload: "Upload Frame",
    admin_choose_file: "Pilih file PNG transparan",
    admin_frame_name: "Nama Frame",
    admin_frame_tags: "Tag Event (pisahkan dengan koma)",
    admin_active: "Aktif",
  },
  en: {
    topbar_message: "We Use Language, Change Language Here",
    landing_title: "Self Photobooth",
    landing_subtitle:
      "Book first (choose 3/5 min package, frame, print copies), then at the booth just take photos.",
    cta_booking: "Start Booking",
    section_gallery_title: "Frame & Event Gallery",
    section_gallery_subtitle:
      "Pick an event theme, preview a frame, then use it for booking.",
    kiosk_requires_booking_title: "Booth requires a Booking",
    kiosk_requires_booking_desc:
      "Create a booking first, then the operator starts the session from the operator page.",
    go_booking: "Go to Booking",
    go_operator: "Go to Operator",
    admin_title: "Admin",
    admin_frames_tab: "Frames",
    admin_packages_tab: "Packages",
    admin_upload: "Upload Frame",
    admin_choose_file: "Choose transparent PNG",
    admin_frame_name: "Frame Name",
    admin_frame_tags: "Event tags (comma separated)",
    admin_active: "Active",
  },
};

export function t(lang, key) {
  const l = DICT[lang] ? lang : DEFAULT_LANG;
  return DICT[l]?.[key] ?? DICT[DEFAULT_LANG]?.[key] ?? key;
}
