# PLAN: Change PIN Screen

## FIGMA REFERENCE
- `Figma_Trainer/Profile/Change PIN.png`
- `Figma_Trainer/Profile/Change PIN-1.png`

## SCREEN PURPOSE
Mengubah PIN keamanan akun. Flow: input old PIN → input new PIN → confirm new PIN.

## NAVIGATION CONTEXT
- **Masuk dari:** Profile → Privacy Settings → Change PIN
- **Route:** `/trainer/profile/privacy`

## IMPLEMENTATION PROMPT
```
Buat screen Change PIN sesuai Figma_Trainer/Profile/Change PIN.png dan -1.

Three-step flow:
1. Input Old PIN: "Enter current PIN" + 6-digit input
2. Input New PIN: "Create new PIN" + 6-digit input
3. Confirm New PIN: "Confirm new PIN" + 6-digit input

Layout per step:
- Back button
- Lock icon gold 64x64
- Title (berubah per step)
- 6 PIN dots
- Hidden numeric input
- "Forgot PIN?" link (step 1 only)

WAJIB:
- Validasi: new PIN != old PIN
- Confirm PIN harus match
- Haptic feedback
- Pin verification dengan server
```
