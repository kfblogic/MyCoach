# PLAN: Bookings — Active Tab

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Bookings/Active.png`

## SCREEN PURPOSE
List booking aktif (pending, upcoming, ongoing, in_progress) — tab view.

## NAVIGATION CONTEXT
- **Masuk dari:** Home → History atau Schedule
- **Route:** `/trainer/history` atau `/trainer/schedule`

## IMPLEMENTATION PROMPT
```
Buat screen Active Bookings list sesuai Figma_Trainer/Bookings/Bookings/Active.png.

Layout:
1. Header: "Active Bookings" title
2. Tab bar: Active | Completed | Cancelled
3. Search bar + filter icon
4. List booking cards (FlatList):
   - Each card: top color bar (sesuai status)
   - Customer initial avatar (colored circle)
   - Customer name bold
   - Category
   - Date + time
   - Status pill (color-coded)
   - "Sesi tambahan" badge jika ada
   - Arrow right
5. Empty state jika tidak ada

WAJIB:
- Tab switching (Active/Completed/Cancelled)
- Pull-to-refresh
- Status colors: pending_confirmation=amber, upcoming=blue, ongoing=green, in_progress=purple
- Theme-aware
```
