# PLAN: Balance Screen

## FIGMA REFERENCE
`Figma_Trainer/Home/Balance.png`

## SCREEN PURPOSE
Menampilkan saldo/points trainer secara detail. Melihat history transaksi points (in/out).

## NAVIGATION CONTEXT
- **Masuk dari:** Home → Points card
- **Keluar ke:** Withdraw atau back

## IMPLEMENTATION PROMPT
```
Buat screen Balance sesuai Figma_Trainer/Home/Balance.png.

Layout:
1. Header: back button + "Balance" title gold
2. Total Balance Card:
   - Large number gold bold (points)
   - Label "Available Points"
   - "Withdraw" button gold
3. Points History List (FlatList):
   - Item: icon (in: green arrow up, out: red arrow down)
   - Amount (+/-)
   - Description
   - Date
   - Divider

WAJIB:
- Realtime balance dari tabel trainer_points_history
- Theme-aware (useTheme)
- Pull-to-refresh
- Format currency/number dengan locale ID
```
