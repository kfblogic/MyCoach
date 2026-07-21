# PLAN: Complete Registration Screen

## FIGMA REFERENCE
- `Figma_Trainer/Sign Up/Complete Registration.png`
- `Figma_Trainer/Sign Up/Complete Registration-1.png`
- `Figma_Trainer/Sign Up/Complete Registration-2.png`
- `Figma_Trainer/Sign Up/Complete Registration-3.png`

## SCREEN PURPOSE
Multi-step form untuk melengkapi data registrasi: Nama lengkap, Email, Password, Tanggal lahir, Gender, Foto profil, dll.

## NAVIGATION CONTEXT
- **Masuk dari:** Create PIN
- **Keluar ke:** Coach Profile Ready / Trainer Ready

## IMPLEMENTATION PROMPT
```
Buat screen Complete Registration wizard sesuai Figma_Trainer/Sign Up/Complete Registration.png dan varian -1,-2,-3.

Multi-step form dengan progress indicator.

Steps (dari varian gambar):
1. Step 1: Personal Info
   - Full name input
   - Date of birth (date picker)
   - Gender (dropdown: Male/Female)
2. Step 2: Contact
   - Email input
   - Phone input
3. Step 3: Profile Photo
   - Avatar placeholder + upload button
   - Camera/gallery picker
4. Step 4: Bio/About
   - TextArea untuk bio singkat

Layout umum:
- Progress bar top (4 dots/steps, gold = completed)
- Back button
- Step title
- Form inputs (bg #1A1A1A, borderRadius 14)
- Next/Continue button gold bottom
- Skip button optional

WAJIB:
- Validasi per step sebelum lanjut
- Data dikumpulkan dan disubmit di step terakhir
- Loading state saat submit
- Error handling per field
```
