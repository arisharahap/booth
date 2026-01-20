import React from "react";

import TopLanguageBar from "@/components/minarsih/TopLanguageBar";
import Navbar from "@/components/minarsih/Navbar";
import PhotoboothKiosk from "@/components/photobooth/PhotoboothKiosk";

import { mockBooth, mockSite } from "@/mock/mock";

export default function BoothPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* We keep the Minarsih-style top bar as the visual reference */}
      <TopLanguageBar languages={mockSite.languages} currentCode="id" />
      <Navbar nav={mockSite.nav} />

      <PhotoboothKiosk config={mockBooth} />
    </div>
  );
}