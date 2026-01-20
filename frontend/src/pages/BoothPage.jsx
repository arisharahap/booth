import React from "react";

import TopLanguageBar from "@/components/minarsih/TopLanguageBar";
import Navbar from "@/components/minarsih/Navbar";
import OperatorGate from "@/components/operator/OperatorGate";
import PhotoboothKiosk from "@/components/photobooth/PhotoboothKiosk";

import { mockBooth, mockSite } from "@/mock/mock";

function getActiveBooking() {
  try {
    const raw = window.localStorage.getItem("photobooth_active_booking_server");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function BoothPage() {
  const booking = getActiveBooking();

  return (
    <div className="min-h-screen bg-white">
      <TopLanguageBar languages={mockSite.languages} currentCode="id" />
      <Navbar nav={mockSite.nav} />

      <OperatorGate>
        {({ authHeaders }) => (
          <PhotoboothKiosk
            config={mockBooth}
            booking={booking}
            authHeaders={authHeaders}
          />
        )}
      </OperatorGate>
    </div>
  );
}