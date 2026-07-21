# PLAN: Earnings Screen

## FIGMA REFERENCE
- `Figma_Trainer/Profile/Earnings.png`
- `Figma_Trainer/Profile/Earnings-1.png`

## SCREEN PURPOSE
Menampilkan pendapatan trainer — total, history, chart.

## NAVIGATION CONTEXT
- **Masuk dari:** Profile → My Earnings
- **Route:** `/trainer/withdraw`

## IMPLEMENTATION PROMPT
```
Buat screen Earnings sesuai Figma_Trainer/Profile/Earnings.png dan -1.

LAYOUT:
1. Header: back + "Earnings" title
2. Total earnings card (large number gold bold)
3. Period selector: "This Week", "This Month", "All Time"
4. Earnings chart (bar/line chart)
5. Earnings breakdown:
   - Per session income list
   - Date, customer, amount
6. "Withdraw" button gold

WAJIB:
- Data dari trainer.total_income
- Chart period filter
- Theme-aware
```
