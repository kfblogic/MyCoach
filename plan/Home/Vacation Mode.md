# PLAN: Vacation Mode Screen

## FIGMA REFERENCE
`Figma_Trainer/Home/Vacation Mode.png`

## SCREEN PURPOSE
Mengatur mode liburan: menonaktifkan sementara semua booking baru.

## IMPLEMENTATION PROMPT
```
Buat screen Vacation Mode sesuai Figma_Trainer/Home/Vacation Mode.png.

Layout:
1. Header: back + "Vacation Mode"
2. Toggle switch (on/off)
3. Date range picker (start - end vacation)
4. Message auto-reply input
5. "Apply" button
6. Active vacation card (jika sedang aktif)
   - Date range
   - Status "Active" pill
   - Deactivate button

WAJIB:
- Update trainer profile (is_vacation flag)
- Auto-reply di chat saat vacation mode on
```
