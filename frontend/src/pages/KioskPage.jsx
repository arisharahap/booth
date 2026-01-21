import React from "react";

import OperatorGate from "@/components/operator/OperatorGate";
import PhotoboothKiosk from "@/components/photobooth/PhotoboothKiosk";
import { mockBooth } from "@/mock/mock";

function getActiveBooking() {
  try {
    const raw = window.localStorage.getItem("photobooth_active_booking_server");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// KIOSK is intentionally minimal: no navbar/top language bar.
export default function KioskPage() {
  const booking = getActiveBooking();

  return (
    <div className="min-h-screen bg-white">
      <OperatorGate>
        {() => <PhotoboothKiosk config={mockBooth} booking={booking} />}
      </OperatorGate>
    </div>
  );
}
