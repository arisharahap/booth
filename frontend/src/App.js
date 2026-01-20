import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import ProductDetailPaket3 from "@/pages/ProductDetailPaket3";
import BookingPage from "@/pages/BookingPage";
import BoothPage from "@/pages/BoothPage";
import OperatorPage from "@/pages/OperatorPage";

function App() {
  return (
    <div>
      <BrowserRouter>
        <Routes>
          {/* Landing (optional) */}
          <Route path="/" element={<ProductDetailPaket3 />} />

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
