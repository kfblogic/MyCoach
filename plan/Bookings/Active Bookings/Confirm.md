# PLAN: Booking Status — Confirmed

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Active Bookings/Confirm.png`

## SCREEN PURPOSE
Booking yang sudah dikonfirmasi oleh trainer. Menampilkan detail dan opsi untuk memulai sesi.

## IMPLEMENTATION PROMPT
```
Buat screen Confirmed Booking sesuai Figma_Trainer/Bookings/Active Bookings/Confirm.png.

Layout:
1. Header: back + "Confirmed" title
2. Booking card with green status pill "Confirmed"
3. Customer info: avatar, name, contact
4. Session details: date, time, duration, category
5. Location (with map link)
6. Action buttons:
   - "Start Session" (gold, primary)
   - "Reschedule" (outline)
   - "Cancel" (red outline, if >1h before)
7. "Message Customer" chat button

WAJIB:
- Status: upcoming (confirmed)
- Integration dengan calendar
- Loading actions
```
