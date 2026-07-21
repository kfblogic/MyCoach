# PLAN: Add Session Plan Screen

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Add Session Plan.png`

## SCREEN PURPOSE
Trainer menambahkan rencana sesi latihan untuk customer.

## IMPLEMENTATION PROMPT
```
Buat screen Add Session Plan sesuai Figma_Trainer/Bookings/Add Session Plan.png.

Layout:
1. Header: back + "Add Session Plan"
2. Session info: customer, date, duration
3. Form fields:
   - Goal/Objective (textarea)
   - Exercises list (add/remove):
     * Exercise name
     * Sets
     * Reps
     * Duration/rest
   - Add Exercise button
4. Notes (textarea)
5. "Save Plan" gold button

WAJIB:
- Dynamic exercise list (add/remove items)
- Theme-aware
- Save ke DB (session_plans table)
```
