# PLAN: Finish Session Screen

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Active Bookings/Finish Session.png`

## SCREEN PURPOSE
Form untuk menyelesaikan sesi — input durasi, kalori, foto, notes, dan rating.

## NAVIGATION CONTEXT
- **Masuk dari:** Schedule → tap "Done" pada sesi in_progress
- **Route:** `/trainer/training-finish`
- **Keluar ke:** Booking detail atau Share Notes

## IMPLEMENTATION PROMPT
```
Buat screen Finish Session sesuai Figma_Trainer/Bookings/Active Bookings/Finish Session.png.

Form untuk menyelesaikan sesi latihan.

Layout:
1. Header: back + "Finish Session" title
2. Session info card: customer, date, start-end time, duration
3. Form fields:
   - Actual Duration (in minutes) — numeric input
   - Calories Burned — numeric input
   - Photos (upload multiple): grid layout, camera/gallery
   - Notes/Summary — textarea
   - Customer Rating (1-5 stars)
4. "Save & Finish" button gold
5. "Share Notes" checkbox

WAJIB:
- Photo upload with expo-image-picker
- Star rating component
- Save ke session_records table
- Navigasi ke booking detail setelah selesai
- Theme-aware
```
