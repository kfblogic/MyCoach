# PLAN: Withdraw Balance Screen

## FIGMA REFERENCE
- `Figma_Trainer/Home/Withdraw Balance.png`
- `Figma_Trainer/Home/Withdraw Balance-1.png`
- `Figma_Trainer/Home/Withdraw Succesful.png`

## SCREEN PURPOSE
Menarik saldo points/income trainer. Flow: pilih nominal → konfirmasi PIN → success.

## NAVIGATION CONTEXT
- **Masuk dari:** Home → Points atau Balance
- **Route:** `/trainer/withdraw`

## IMPLEMENTATION PROMPT
```
Buat screen Withdraw Balance sesuai Figma_Trainer/Home/Withdraw Balance.png, -1, dan Withdraw Succesful.png.

Tiga screen dalam satu flow:

SCREEN 1: Withdraw Balance
- Header: "Withdraw Balance"
- Current balance display (large gold text)
- Amount input: numeric keyboard, max = balance
- Quick amount buttons: 50rb, 100rb, 200rb, 500rb
- Bank account info card (dari saved bank accounts)
- "Withdraw" button gold (disabled jika amount > balance atau amount = 0)

SCREEN 2: Confirm Withdraw (Withdraw Balance-1)
- Ringkasan: amount, bank, fee (if any)
- Input PIN 6-digit untuk konfirmasi
- "Confirm" button

SCREEN 3: Withdraw Successful
- CheckCircleIcon 80x80 green
- "Withdrawal Successful"
- Amount withdrawn
- Estimated arrival time
- "Done" button → back to home

WAJIB:
- Pin verification sebelum withdraw
- Integration dengan trainer_points_history
- Minimum withdraw amount
- Loading state
```
