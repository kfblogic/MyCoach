# PLAN: Reschedule Confirmation

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Active Bookings/Reschedule Confirm.png`

## SCREEN PURPOSE
Konfirmasi perubahan jadwal — menampilkan ringkasan jadwal lama vs baru.

## IMPLEMENTATION PROMPT
```
Buat screen Reschedule Confirmation sesuai Figma_Trainer/Bookings/Active Bookings/Reschedule Confirm.png.

Layout:
1. "Reschedule Confirmation" title
2. Comparison card:
   - Old schedule: date, time (strikethrough, red)
   - New schedule: date, time (green)
3. Customer info
4. "Confirm Reschedule" gold button
5. "Cancel" outline button

WAJIB:
- Update booking di DB
- Kirim notifikasi ke customer
- Loading state
```
