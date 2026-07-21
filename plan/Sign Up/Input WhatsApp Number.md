# PLAN: Input WhatsApp Number Screen

## FIGMA REFERENCE
`Figma_Trainer/Sign Up/Input WhatsApp Number.png`

## SCREEN PURPOSE
Input nomor WhatsApp untuk verifikasi dan komunikasi dengan customer.

## NAVIGATION CONTEXT
- **Masuk dari:** Sign Up wizard
- **Keluar ke:** OTP verification

## IMPLEMENTATION PROMPT
```
Buat screen Input WhatsApp Number sesuai Figma_Trainer/Sign Up/Input WhatsApp Number.png.

Layout:
1. Back button
2. Icon: ChatBubbleBottomCenterIcon / phone icon 64x64 gold
3. Title "Enter Your WhatsApp Number" putih bold 22px
4. Subtitle "We'll send you an OTP to verify your number" #888 14px
5. Input: country code picker + phone number input
   - Country code: dropdown + flag (+62)
   - Phone: bg #1A1A1A, border gold, keyboard numeric
6. "Send OTP" button gold full width
7. "I'll do this later" link #666

WAJIB:
- Format nomor: +62 xxx-xxxx-xxxx
- Validasi minimal 10 digit
```
