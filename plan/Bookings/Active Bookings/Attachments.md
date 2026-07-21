# PLAN: Session Attachments

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Active Bookings/Attachments.png`

## SCREEN PURPOSE
Melihat semua attachment/foto dari sesi tertentu.

## NAVIGATION CONTEXT
- **Masuk dari:** Finish Session atau Booking Detail
- **Keluar ke:** Preview attachment full screen

## IMPLEMENTATION PROMPT
```
Buat screen Session Attachments sesuai Figma_Trainer/Bookings/Active Bookings/Attachments.png.

Layout:
1. Header: back + "Attachments" title
2. Grid view foto (2 columns):
   - Thumbnail images
   - Tap → full screen preview
3. Upload new photos button
4. Per-attachment: delete option
5. Download option

WAJIB:
- expo-image-picker untuk upload
- Full screen image viewer
- Grid masonry/grid layout
```
