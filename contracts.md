# Contracts (Frontend ↔ Backend)

## Scope
Self‑photobooth MVP:
- Booking (nama, gmail, WA, tanggal, jumlah copy print, paket 3/5 menit, frame pilihan)
- Operator/Admin protected by PIN (multi PIN supported) + seeded default PIN
- Rule: booking hanya berlaku **hari yang dipilih** (timezone **Asia/Jakarta/WIB**). Jika tidak dipakai pada hari itu → hangus.
- Pembayaran: Duitku QRIS **BELUM DIINTEGRASIKAN** (user belum punya akun). Sementara status pembayaran bisa ditandai operator (offline).

---

## What is MOCKED right now (frontend)
- Booking submit masih menyimpan ke localStorage (photobooth_bookings)
- Operator sessions masih localStorage
- Galeri frame & event:
  - gambar frame diambil dari `/public/frames/manifest.json`
  - metadata tema/tag/deskripsi masih mock (`src/mock/mockFrames.js`)
- Payment modal: hanya placeholder (tidak menampilkan QRIS asli)

These will be replaced by APIs below.

---

## Data Models (MongoDB)
### Package
- `id` (uuid)
- `label`
- `duration_minutes` (int) : 3 / 5
- `price_idr` (int)
- `active` (bool)
- timestamps

### Operator
- `id` (uuid)
- `display_name`
- `pin_hash` (pbkdf2/bcrypt via passlib)
- `active` (bool)
- timestamps

### OperatorSession
- `token` (uuid)
- `operator_id`
- `expires_at`
- timestamps

### Booking
- `id` (uuid)
- `status`: `pending_payment | paid | active | used | expired | cancelled`
- `name`, `email`, `whatsapp`
- `booking_date` (YYYY-MM-DD, WIB)
- `package_id`
- `frame_id` (string, matches manifest id)
- `print_copies` (int)
- `start_at` (datetime, set when booth starts)
- `expires_at` (datetime, start_at + duration)
- timestamps

---

## API Contracts (all routes prefixed with `/api`)

### Auth (Operator PIN)
1) `POST /api/operators/login`
- Body: `{ "pin": "170304" }`
- Response: `{ "token": "...", "operator": {"id":..., "display_name":...}, "expires_at": "..." }`

2) `GET /api/operators/me`
- Headers: `Authorization: Bearer <token>`
- Response: operator profile

### Packages
1) `GET /api/packages`
- Public
- Response: list packages

2) `PUT /api/packages/{package_id}`
- Operator auth required
- Body: partial `{label?, duration_minutes?, price_idr?, active?}`

### Bookings
1) `POST /api/bookings`
- Public
- Body: `{ name, email, whatsapp, booking_date:"YYYY-MM-DD", package_id, frame_id, print_copies }`
- Response: booking object (status starts as `pending_payment`)

2) `POST /api/bookings/search`
- Operator auth required
- Body: `{ booking_date:"YYYY-MM-DD", whatsapp?:string, email?:string }`
- Response: list matching bookings (only `paid`/`active`)

3) `POST /api/bookings/{booking_id}/mark_paid`
- Operator auth required
- Body: `{ method: "offline" }`
- Response: updated booking

4) `GET /api/bookings/today`
- Operator auth required
- Response: bookings for today (WIB), typically `paid/active`

### Booth
1) `POST /api/booth/start`
- Operator auth required
- Body: `{ booking_id }`
- Response: updated booking with `start_at`, `expires_at`, status `active`

---

## Frontend Integration Plan
- Replace localStorage booking save with `POST /api/bookings`
- Add Operator PIN gate:
  - store token in localStorage
  - attach token to axios requests
- Operator page:
  - login via PIN
  - view bookings today
  - mark paid
- Booth page:
  - fetch/search booking by WA/email
  - start session → timer starts immediately (rule #3)

---

## Duitku (Future)
When user has Duitku account:
- Add backend env vars (merchantCode, apiKey) and endpoints:
  - `POST /api/payment/createInvoice`
  - `POST /api/payment/callback`
  - `GET /api/payment/status/{merchantOrderId}`
- Replace `mark_paid` with payment webhook driven status update.
