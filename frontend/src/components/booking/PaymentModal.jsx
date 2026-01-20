import React from "react";
import { CreditCard, Info } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function PaymentModal({ open, onOpenChange, booking }) {
  const amount = booking?.package?.price || 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" /> Pembayaran QRIS
          </DialogTitle>
          <DialogDescription>
            Metode pembayaran: <b>Duitku (QRIS)</b>
          </DialogDescription>
        </DialogHeader>

        <Card className="border-neutral-200 p-4">
          <div className="text-sm text-muted-foreground">Total</div>
          <div className="mt-1 text-2xl font-extrabold">
            Rp {Number(amount).toLocaleString("id-ID")}
          </div>
          <div className="mt-2 text-sm text-muted-foreground">
            Booking untuk: <b>{booking?.name || "-"}</b>
          </div>
        </Card>

        <div className="rounded-xl border border-dashed bg-muted/40 p-6">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-white">
              <Info className="h-5 w-5 text-neutral-700" />
            </div>
            <div>
              <div className="text-sm font-semibold">QRIS belum aktif</div>
              <div className="mt-1 text-sm text-muted-foreground">
                Untuk menampilkan QRIS asli dari Duitku, backend perlu kredensial
                <b> merchantCode</b> & <b>apiKey</b> (sandbox/production).
              </div>
              <div className="mt-3 text-sm text-muted-foreground">
                Di tahap ini, sistem akan menyimpan booking sebagai <b>MENUNGGU
                PEMBAYARAN</b>.
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            className="w-full rounded-full"
            onClick={() => onOpenChange(false)}
          >
            Tutup
          </Button>
          <Button
            className="w-full rounded-full bg-[#3B82F6] text-white hover:bg-[#2F6FE0]"
            onClick={() => {
              // No mocking third-party payment success.
              onOpenChange(false);
            }}
          >
            Saya Mengerti
          </Button>
        </div>

        <div className="text-xs text-muted-foreground">
          Catatan: Integrasi Duitku belum dijalankan (tidak ada QR real) sampai
          Anda menyediakan kredensial sandbox.
        </div>
      </DialogContent>
    </Dialog>
  );
}
