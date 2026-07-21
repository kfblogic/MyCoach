# PLAN: Reschedule Bookings Screen

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Reschedule Bookings.png`

## SCREEN PURPOSE
Flow reschedule booking — memilih tanggal dan jam baru untuk sesi yang akan diubah jadwalnya.

## NAVIGATION CONTEXT
- **Masuk dari:** Active Booking detail
- **Keluar ke:** Booking detail (setelah reschedule)

## IMPLEMENTATION PROMPT
```
Buat screen Reschedule Bookings sesuai Figma_Trainer/Bookings/Reschedule Bookings.png.

Layout:
1. Header: back + "Reschedule Booking" title
2. Current booking info card:
   - Customer name
   - Current date & time
   - Category
3. Calendar date picker (min: tomorrow)
4. Time slot picker (available slots)
5. Reason input (optional)
6. "Confirm Reschedule" gold button
7. Loading state

WAJIB:
- Validasi jadwal baru tidak bentrok
- Notifikasi ke customer
- Update booking di DB
```
