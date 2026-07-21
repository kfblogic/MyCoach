# PLAN: Add Bank Account Screen

## FIGMA REFERENCE
`Figma_Trainer/Profile/Add Bank Account.png`

## SCREEN PURPOSE
Menambahkan rekening bank untuk pencairan dana.

## NAVIGATION CONTEXT
- **Masuk dari:** Profile → Bank Account
- **Route:** `/trainer/bankconfig`

## IMPLEMENTATION PROMPT
```
Buat screen Add Bank Account sesuai Figma_Trainer/Profile/Add Bank Account.png.

LAYOUT:
1. Header: back + "Add Bank Account"
2. Form:
   - Bank name selector (dropdown: BCA, BRI, Mandiri, etc.) — option dengan logo bank
   - Account number input (numeric)
   - Account holder name input
   - Branch (optional)
3. "Save" button gold
4. "Cancel" link

WAJIB:
- Validasi nomor rekening
- Format nama pemilik sesuai KTP
- Save ke trainer_bank_accounts table
```
