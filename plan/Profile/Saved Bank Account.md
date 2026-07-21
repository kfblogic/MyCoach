# PLAN: Saved Bank Account Screen

## FIGMA REFERENCE
`Figma_Trainer/Profile/Saved Bank Account.png`

## SCREEN PURPOSE
Menampilkan daftar rekening bank yang sudah disimpan.

## IMPLEMENTATION PROMPT
```
Buat screen Saved Bank Accounts sesuai Figma_Trainer/Profile/Saved Bank Account.png.

LAYOUT:
1. Header: back + "Bank Accounts" + Add icon
2. List bank accounts (FlatList):
   - Bank logo + name
   - Account number (masked: ****1234)
   - Account holder name
   - Default badge (jika default)
   - Set as default button
   - Edit icon
   - Delete icon
3. "Add Bank Account" button (dashed border)
4. Empty state: "No bank accounts yet"

WAJIB:
- Data dari trainer_bank_accounts
- Set default account
- Swipe to delete
```
