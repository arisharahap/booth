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

          {/* Self-photobooth */}
          <Route path="/booth" element={<BoothPage />} />
          <Route path="/operator" element={<OperatorPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
