# PLAN: Coach Profile (Public View)

## FIGMA REFERENCE
`Figma_Trainer/Profile/Coach Profile.png`

## SCREEN PURPOSE
Tampilan profil coach seperti yang dilihat oleh customer. Menampilkan foto, bio, spesialisasi, rating, reviews, dan video.

## NAVIGATION CONTEXT
- **Masuk dari:** Profile → Preview Profile
- **Route:** `/trainer/profile-preview`
- **Keluar ke:** Back

## IMPLEMENTATION PROMPT
```
Buat screen Coach Profile (public view) sesuai Figma_Trainer/Profile/Coach Profile.png.

LAYOUT (ScrollView):

1. COVER + AVATAR:
   - Cover gradient/image background (gold overlay)
   - Avatar 100x100 rounded (center, border white 3px)
   - Name putih bold 24px
   - Location (MapPinIcon + city)
   - Rating stars + review count

2. BIO SECTION:
   - "About" title gold
   - Bio text putih 14px, multiline

3. SPECIALIZATIONS:
   - "Specializations" title
   - Tags/chips: gold bg, dark text

4. CERTIFICATIONS:
   - List sertifikat: name + issuing org + year

5. REVIEWS:
   - "Reviews" title + "View All"
   - Review cards: avatar, name, rating stars, date, comment

6. VIDEOS:
   - Horizontal scroll video thumbnails

7. CONTACT BUTTON:
   - "Book a Session" / "Contact Me" gold button

WAJIB:
- Data dari profile trainer
- Theme-aware
- Verified badge display
```
