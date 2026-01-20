// MOCK Frame gallery metadata (themes/tags/event) for landing page.
// Frame images themselves should come from /public/frames/manifest.json.

export const frameMetaById = {
  "sample-blue": {
    tags: ["Classic", "Elegant"],
    description: "Frame elegan dengan border bersih. Cocok untuk event formal & corporate.",
  },
  "halloween-gold": {
    tags: ["Halloween"],
    description: "Tema Halloween elegan (gold/black) untuk event malam.",
  },
  "wedding-minimal": {
    tags: ["Wedding"],
    description: "Tema wedding minimalis, cocok untuk resepsi dan engagement.",
  },
  "birthday-champagne": {
    tags: ["Birthday"],
    description: "Tema ulang tahun elegan (champagne) dengan vibe premium.",
  },
  "graduation-night": {
    tags: ["Graduation"],
    description: "Tema wisuda modern dengan warna gelap elegan.",
  },
};

export const defaultThemes = [
  "Elegant",
  "Classic",
  "Wedding",
  "Birthday",
  "Graduation",
  "Halloween",
];
