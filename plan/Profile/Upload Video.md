# PLAN: Upload Video Screen

## FIGMA REFERENCE
- `Figma_Trainer/Profile/Upload Video.png`
- `Figma_Trainer/Profile/Upload Video-1.png`
- `Figma_Trainer/Profile/Upload Video-2.png`

## SCREEN PURPOSE
Upload video profil/latihan trainer untuk ditampilkan di profile.

## NAVIGATION CONTEXT
- **Masuk dari:** Profile → Videos → Upload

## IMPLEMENTATION PROMPT
```
Buat screen Upload Video sesuai Figma_Trainer/Profile/Upload Video.png, -1, -2.

LAYOUT:
1. Header: back + "Upload Video"
2. Upload area:
   - Large dashed border box
   - Video icon/thumbnail
   - "Tap to upload" text
3. Video details form:
   - Title input
   - Description textarea
   - Category/type selector
4. Upload progress bar
5. "Upload" button gold

VARIAN:
- Upload Video.png: empty state (dashed box)
- Upload Video-1.png: with preview thumbnail
- Upload Video-2.png: uploading state with progress bar

WAJIB:
- expo-image-picker (video mode)
- Video thumbnail generation
- Upload progress indicator
- Integration with Supabase Storage
```
