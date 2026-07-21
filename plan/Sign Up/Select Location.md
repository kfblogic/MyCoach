# PLAN: Select Location Screen

## FIGMA REFERENCE
`Figma_Trainer/Sign Up/Select Location.png`

## SCREEN PURPOSE
Memilih lokasi/daerah trainer saat pendaftaran. Menggunakan search + list daerah.

## NAVIGATION CONTEXT
- **Masuk dari:** Sign Up wizard step
- **Keluar ke:** Next step registrasi

## VISUAL DESIGN SPECS

### Layout
| Elemen | Posisi |
|--------|--------|
| Search bar | top |
| List lokasi | below |
| Selected location | marked |

### Warna
- Dark-only
- Search bg #1A1A1A
- Location item: border bottom #333

## IMPLEMENTATION PROMPT
```
Buat screen Select Location sesuai Figma_Trainer/Sign Up/Select Location.png.

Layout:
1. Header: back button + "Select Location" title
2. Search bar: bg #1A1A1A, icon search, placeholder "Search city or region..."
3. List of locations (FlatList):
   - Each item: city name putih + check icon (selected)
   - Divider line #333
   - Selected: gold checkmark
4. "Confirm" button bottom (gold, full width)

WAJIB:
- Search filter realtime
- Single selection
```
