# PLAN: Create PIN Screen

## FIGMA REFERENCE
- `Figma_Trainer/Sign Up/Create PIN.png`
- `Figma_Trainer/Sign Up/Create PIN-1.png`

## SCREEN PURPOSE
Membuat PIN 6-digit baru untuk keamanan akun. Dua kali input (create + confirm).

## NAVIGATION CONTEXT
- **Masuk dari:** OTP verification
- **Keluar ke:** Complete Registration

## IMPLEMENTATION PROMPT
```
Buat screen Create PIN sesuai Figma_Trainer/Sign Up/Create PIN.png dan -1.

Dua state:
1. Create PIN: "Create your 6-digit PIN" 
2. Confirm PIN: "Confirm your PIN"

Layout:
1. Back button
2. LockClosedIcon 64x64 gold
3. Title (berubah sesuai state)
4. Subtitle instruction
5. 6 PIN dot circles (sama dengan Input PIN)
6. Hidden numeric input

WAJIB:
- State create → confirm setelah 6 digit pertama
- Confirm harus match dengan PIN pertama
- Jika tidak match → error + reset
- Haptic feedback
```
