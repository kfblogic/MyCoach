# PLAN: Booking Detail

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Active Bookings/Detail.png`

## SCREEN PURPOSE
Detail lengkap sebuah booking — menampilkan semua informasi booking dan daftar sesi.

## NAVIGATION CONTEXT
- **Masuk dari:** Schedule → tap booking card
- **Keluar ke:** Start Session, Reschedule, Cancel, Chat

## IMPLEMENTATION PROMPT
```
Buat screen Booking Detail sesuai Figma_Trainer/Bookings/Active Bookings/Detail.png.

Layout:
1. Header: back + customer name
2. Customer profile section:
   - Avatar 52x52
   - Name bold
   - Category
   - Profile preview icon
3. Status card: status group + description (sesuai STATUS_CFG)
4. Location card (jika ada): address + "Open Navigation" button
5. Sessions list (scrollable):
   - Per session: date, time, status pill, action buttons
   - Actions: Confirm, Reject, Start, Done, Cancel (sesuai status)
6. Bottom action bar (contextual):
   - Confirm all / Start / Done / Cancel / Message

WAJIB:
- Per-session actions (confirm/reject individual sessions)
- Bottom sheet style modal
- Swipe down to close
- Theme-aware
```
