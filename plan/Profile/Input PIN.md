# PLAN: Input PIN (Profile)

## FIGMA REFERENCE
- `Figma_Trainer/Profile/Input PIN.png`
- `Figma_Trainer/Profile/Input PIN-1.png`

## SCREEN PURPOSE
Input PIN untuk verifikasi di berbagai konteks (dari profile): verifikasi transaksi, ganti PIN, dll.

## IMPLEMENTATION PROMPT
```
Buat screen Input PIN (Profile) sesuai Figma_Trainer/Profile/Input PIN.png dan -1.

Layout:
1. Back button
2. LockClosedIcon 64x64 gold
3. Title: "Enter PIN" atau "Confirm PIN" (sesuai konteks)
4. Subtitle: "Enter your 6-digit PIN to continue"
5. 6 PIN dot circles
6. Hidden numeric input (autoFocus)
7. "Forgot PIN?" link

WAJIB:
- Auto-submit saat 6 digit
- Wrong PIN → shake animation + error
- Context: bisa dari withdraw, change PIN, atau verifikasi
```
