# PLAN: Members List Screen

## FIGMA REFERENCE
`Figma_Trainer/Home/Members.png`

## SCREEN PURPOSE
Menampilkan daftar customer/member yang pernah booking dengan trainer.

## NAVIGATION CONTEXT
- **Masuk dari:** Home atau sidebar menu
- **Keluar ke:** Member Details (ketika tap member)

## IMPLEMENTATION PROMPT
```
Buat screen Members list sesuai Figma_Trainer/Home/Members.png.

Layout:
1. Header: "Members" title gold
2. Search bar (icon search + input)
3. List members (FlatList):
   - Avatar 48x48 rounded
   - Name bold
   - Total sessions
   - Last active date
   - Arrow right icon
4. Filter/sort by: recent, most sessions, name

WAJIB:
- Theme-aware
- Data dari booking history (customer unik)
- Search filter realtime
```
