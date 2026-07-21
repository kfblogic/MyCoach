# PLAN: Add Service Screen

## FIGMA REFERENCE
`Figma_Trainer/Profile/Add Service.png`

## SCREEN PURPOSE
Menambahkan layanan baru: pilih kategori, set harga, durasi.

## IMPLEMENTATION PROMPT
```
Buat screen Add Service sesuai Figma_Trainer/Profile/Add Service.png.

LAYOUT:
1. Header: back + "Add Service"
2. Form:
   - Category picker (dropdown/list)
   - Price input (numeric, Rp)
   - Duration input (minutes)
   - Description (textarea, optional)
3. "Save" button gold
4. "Cancel" link

WAJIB:
- Pilih kategori dari existing categories
- Validasi: price > 0, duration > 0
- Save ke DB
```
