# PLAN: Block Time Screen

## FIGMA REFERENCE
`Figma_Trainer/Home/Block Time.png`

## SCREEN PURPOSE
Menentukan waktu blokir (tidak tersedia) di jadwal trainer.

## IMPLEMENTATION PROMPT
```
Buat screen Block Time sesuai Figma_Trainer/Home/Block Time.png.

Layout:
1. Header: back + "Block Time" title
2. Date picker (select date)
3. Time range picker (start - end)
4. Reason input (optional textarea)
5. "Block Time" button gold
6. List of blocked times (FlatList):
   - Date, time range
   - Delete button

WAJIB:
- Integration dengan trainer_availability table
- Conflict detection
```
