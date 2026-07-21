# PLAN: Manage Video Screen

## FIGMA REFERENCE
`Figma_Trainer/Profile/Manage Video.png`

## SCREEN PURPOSE
Mengelola semua video trainer: lihat, edit, hapus, reorder.

## NAVIGATION CONTEXT
- **Masuk dari:** Profile → Videos

## IMPLEMENTATION PROMPT
```
Buat screen Manage Video sesuai Figma_Trainer/Profile/Manage Video.png.

LAYOUT:
1. Header: back + "My Videos" + "Add" button
2. Video list (FlatList, grid 2 columns):
   - Thumbnail with play icon overlay
   - Title below
   - Duration badge
   - Views count
   - Edit icon (→ Edit Video)
   - Delete icon
3. "Add Video" button (dashed card)
4. Empty state: "No videos yet"

WAJIB:
- Grid layout responsive
- Thumbnail dari video
- Integration dengan Supabase Storage
- Delete confirmation
```
