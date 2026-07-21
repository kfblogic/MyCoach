# PLAN: Service Settings Screen

## FIGMA REFERENCE
`Figma_Trainer/Profile/Service Setting.png`

## SCREEN PURPOSE
Mengelola layanan/spesialisasi trainer: kategori, harga, durasi.

## NAVIGATION CONTEXT
- **Masuk dari:** Profile → Service Settings
- **Route:** `/trainer/specializations`

## IMPLEMENTATION PROMPT
```
Buat screen Service Settings sesuai Figma_Trainer/Profile/Service Setting.png.

LAYOUT:
1. Header: back + "Service Settings"
2. List service categories:
   - Each: card with:
     * Icon/emoji
     * Category name bold
     * Price (Rp)
     * Duration (minutes)
     * Status toggle (active/inactive)
     * Edit button
     * Delete button
3. "Add Service" button (dashed border card, plus icon)

WAJIB:
- Integration dengan trainer_specializations table
- Edit modal per service
- Realtime update
- Theme-aware
```
