# PLAN: Start Your First Session

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Start Your First Session.png`

## SCREEN PURPOSE
Empty state bookings — ditampilkan jika trainer belum memiliki booking sama sekali.

## NAVIGATION CONTEXT
- **Masuk dari:** Home → History / Schedule (jika tidak ada data)
- **Keluar ke:** Back to home

## IMPLEMENTATION PROMPT
```
Buat screen Start Your First Session (empty state) sesuai Figma_Trainer/Bookings/Start Your First Session.png.

Layout:
1. Large illustration/icon (calendar/play icon) 100x100 gold/border
2. Title "Start Your First Session" putih bold 20px
3. Description "You haven't had any sessions yet. Complete your profile to start getting bookings." #888 14px, centered, paddingHorizontal wp("10%")
4. "Complete Profile" button gold → /trainer/profile/edit
5. "Browse Guide" link #666

WAJIB:
- Theme-aware
- Tampil jika bookings.length === 0
```
