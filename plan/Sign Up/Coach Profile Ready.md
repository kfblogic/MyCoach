# PLAN: Coach Profile Ready Screen

## FIGMA REFERENCE
`Figma_Trainer/Sign Up/Coach Profile Ready.png`

## SCREEN PURPOSE
Success screen setelah registrasi trainer selesai. Menampilkan preview profil coach dan tombol untuk memulai.

## NAVIGATION CONTEXT
- **Masuk dari:** Complete Registration
- **Keluar ke:** `/trainer`

## IMPLEMENTATION PROMPT
```
Buat screen Coach Profile Ready sesuai Figma_Trainer/Sign Up/Coach Profile Ready.png.

Layout:
1. Success icon (CheckCircleIcon green 80x80)
2. Title "Your Coach Profile is Ready!" putih bold 22px
3. Profile preview card:
   - Avatar photo (rounded, 80x80)
   - Name bold
   - Bio text #888
   - Rating stars
4. "Start Your Journey" gold button → /trainer
5. "Complete Profile Later" link #666

WAJIB:
- Auto-redirect 3 detik opsional
- Data profil dari hasil registrasi
```
