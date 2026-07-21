# PLAN: FAQ Screen

## FIGMA REFERENCE
`Figma_Trainer/Profile/Help & Support/FAQ.png`

## SCREEN PURPOSE
Frequently Asked Questions — daftar pertanyaan dan jawaban umum untuk trainer.

## NAVIGATION CONTEXT
- **Masuk dari:** Profile → Help & Support → FAQ
- **Route:** `/trainer/FAQ`

## IMPLEMENTATION PROMPT
```
Buat screen FAQ sesuai Figma_Trainer/Profile/Help & Support/FAQ.png.

LAYOUT:
1. Header: back + "FAQ" title
2. Search bar: "Search questions..."
3. Accordion list:
   - Each item: question (tap to expand/collapse)
   - Icon: chevron down (collapsed) / up (expanded)
   - Answer: text putih, padding, animasi expand
4. Categories: "Account", "Booking", "Payment", "Verification"

WAJIB:
- Expandable accordion with animation
- Search filter
- Theme-aware
- Data dari FAQ array/DB
```
