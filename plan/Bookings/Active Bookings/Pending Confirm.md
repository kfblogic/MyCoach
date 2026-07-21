# PLAN: Booking Status — Pending Confirm

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Active Bookings/Pending Confirm.png`

## SCREEN PURPOSE
Menampilkan booking dalam status "pending confirmation" — customer sudah booking, trainer harus konfirmasi.

## NAVIGATION CONTEXT
- **Masuk dari:** Schedule / Active Bookings tab
- **Keluar ke:** Booking detail (tap), Confirm/Reject actions

## IMPLEMENTATION PROMPT
```
Buat screen Pending Confirm Booking sesuai Figma_Trainer/Bookings/Active Bookings/Pending Confirm.png.

Layout:
1. Header: back + "Pending Confirmation" title
2. Booking card:
   - Customer avatar + name
   - Category
   - Date & time
   - Location
   - Status pill "Pending Confirmation" (amber)
3. Action buttons:
   - "Confirm" (green)
   - "Reject" (red outline)
4. Notes dari customer (optional)

WAJIB:
- Update booking status di DB
- Notifikasi ke customer
- Loading state
```
