import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import LandingPage from "@/pages/LandingPage";
import BookingPage from "@/pages/BookingPage";
import AdminPage from "@/pages/AdminPage";
import KioskPage from "@/pages/KioskPage";
import OperatorPage from "@/pages/OperatorPage";

function App() {
  return (
    <div>
      <BrowserRouter>
        <Routes>
          {/* Landing */}
          <Route path="/" element={<LandingPage />} />

          {/* Booking + payment */}
          <Route path="/booking" element={<BookingPage />} />

          {/* Admin (web) */}
          <Route path="/admin" element={<AdminPage />} />

          {/* Kiosk (offline booth) */}
          <Route path="/kiosk" element={<KioskPage />} />

          {/* Operator */}
          <Route path="/operator" element={<OperatorPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
