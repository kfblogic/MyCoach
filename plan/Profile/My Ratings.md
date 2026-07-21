# PLAN: My Ratings Screen

## FIGMA REFERENCE
`Figma_Trainer/Profile/My Ratings.png`

## SCREEN PURPOSE
Menampilkan rating dan review dari customer.

## NAVIGATION CONTEXT
- **Masuk dari:** Profile → My Ratings

## IMPLEMENTATION PROMPT
```
Buat screen My Ratings sesuai Figma_Trainer/Profile/My Ratings.png.

LAYOUT:
1. Header: back + "My Ratings" title
2. Overall rating card:
   - Large number (4.8)
   - Stars (5 stars, gold)
   - Total reviews count
3. Rating breakdown bars:
   - 5 ★: ████████ 80%
   - 4 ★: ██████ 60%
   - etc.
4. Reviews list (FlatList):
   - Customer avatar + name
   - Date
   - Stars
   - Review text

WAJIB:
- Data dari reviews table
- Theme-aware
```
