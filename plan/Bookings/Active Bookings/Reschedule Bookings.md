# PLAN: Reschedule — Select New Time

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Active Bookings/Reschedule Bookings.png`

## SCREEN PURPOSE
Memilih waktu baru untuk sesi yang direschedule, menampilkan slot yang tersedia.

## NAVIGATION CONTEXT
- **Masuk dari:** Booking Detail → Reschedule
- **Keluar ke:** Confirm reschedule

## IMPLEMENTATION PROMPT
```
Buat screen Reschedule — Select New Time sesuai Figma_Trainer/Bookings/Active Bookings/Reschedule Bookings.png.

Layout:
1. Calendar date picker (hari yang tersedia ditandai gold)
2. Time slot grid (available slots):
   - Each slot: time text, gold jika tersedia, gray jika booked
3. Selected slot: highlighted gold border
4. "Confirm New Schedule" button
5. Reason/catatan (optional)

WAJIB:
- Cek availability trainer di tanggal tersebut
- Tidak boleh bentrok dengan booking lain
- Notifikasi ke customer setelah konfirmasi
```
