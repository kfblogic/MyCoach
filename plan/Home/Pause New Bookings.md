# PLAN: Pause New Bookings Screen

## FIGMA REFERENCE
`Figma_Trainer/Home/Pause New Bookings.png`

## SCREEN PURPOSE
Menjeda sementara penerimaan booking baru tanpa menonaktifkan akun sepenuhnya.

## IMPLEMENTATION PROMPT
```
Buat screen Pause New Bookings sesuai Figma_Trainer/Home/Pause New Bookings.png.

Layout:
1. Toggle switch "Pause New Bookings"
2. Reason selector (dropdown): "Too busy", "Holiday", "Personal", etc.
3. Duration: "Until tomorrow", "Until next week", "Custom"
4. Custom date picker jika pilih "Custom"
5. Note untuk customer (optional text area)
6. Status indicator: "Bookings are paused" atau "Accepting bookings"
7. "Save" button

WAJIB:
- Update availability status di DB
- Real-time update ke customer side
```
