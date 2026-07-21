# PLAN: Completed Session Detail

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Completed Bookings/Session.png`

## SCREEN PURPOSE
Detail sesi yang sudah selesai — menampilkan report lengkap: foto, kalori, durasi, rating, notes.

## NAVIGATION CONTEXT
- **Masuk dari:** Completed Bookings tab → tap item
- **Keluar ke:** Share notes / back

## IMPLEMENTATION PROMPT
```
Buat screen Completed Session Detail sesuai Figma_Trainer/Bookings/Completed Bookings/Session.png.

Layout:
1. Header: back + "Session Report" title
2. Customer section: avatar, name, category
3. Completed session info:
   - Date & time
   - Duration (actual)
   - Calories burned
4. Photos grid (dari session)
5. Rating: stars (1-5) + review text
6. Trainer notes
7. "Share Report" button
8. "Back to Bookings" link

WAJIB:
- Theme-aware
- Expandable photo gallery
- Data dari session_records table
```
