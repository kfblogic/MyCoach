# PLAN: Member Details Screen

## FIGMA REFERENCE
`Figma_Trainer/Home/Members Details.png`

## SCREEN PURPOSE
Detail profil customer tertentu: info pribadi, riwayat sesi, health data.

## NAVIGATION CONTEXT
- **Masuk dari:** Members list
- **Keluar ke:** Chat atau Health Assessment

## IMPLEMENTATION PROMPT
```
Buat screen Member Details sesuai Figma_Trainer/Home/Members Details.png.

Layout:
1. Header: back + "Member Details" + chat icon
2. Profile card:
   - Avatar 80x80 rounded
   - Name bold
   - Email, Phone, Location
3. Stats: Total Sessions, Last Session, Member Since
4. Sessions History list:
   - Date, time, category
   - Status pill
5. Chat button (→ chatroom)

WAJIB:
- Theme-aware
- Data dari DB (profiles + bookings)
```
