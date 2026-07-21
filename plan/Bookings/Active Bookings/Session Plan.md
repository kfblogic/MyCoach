# PLAN: View Session Plan

## FIGMA REFERENCE
`Figma_Trainer/Bookings/Active Bookings/Session Plan.png`

## SCREEN PURPOSE
Melihat rencana sesi yang sudah dibuat trainer untuk customer.

## NAVIGATION CONTEXT
- **Masuk dari:** Booking Detail atau Start Session
- **Keluar ke:** Edit plan atau back

## IMPLEMENTATION PROMPT
```
Buat screen View Session Plan sesuai Figma_Trainer/Bookings/Active Bookings/Session Plan.png.

Layout:
1. Header: back + "Session Plan" + edit icon
2. Session info: customer, date, time
3. Goal section
4. Exercises list (numbered):
   - Exercise name
   - Sets x Reps
   - Rest time
   - Notes
5. Trainer notes
6. "Edit Plan" button
7. "Mark as Complete" button (checklist per exercise)

WAJIB:
- Data dari session_plans table
- Checkbox per exercise untuk tracking
```
