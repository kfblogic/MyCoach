# PLAN: Set Availability Screen

## FIGMA REFERENCE
`Figma_Trainer/Calendar/Set Availability.png`

## SCREEN PURPOSE
Mengatur ketersediaan jadwal trainer: hari, jam, dan grup booking.

## NAVIGATION CONTEXT
- **Masuk dari:** Home → Availability
- **Route:** `/trainer/availability`

## IMPLEMENTATION PROMPT
```
Buat screen Set Availability sesuai Figma_Trainer/Calendar/Set Availability.png.

Layout:
1. Header: back + "Set Availability" title
2. Day selector (7 days, horizontal chips):
   - Each: toggle on/off
   - Selected: gold bg, black text
   - Not selected: dark bg, gray text
3. Time range per day:
   - Start time picker
   - End time picker
   - "Add time slot" (multiple slots per day)
4. Group booking toggle:
   - "Accept group bookings" switch
   - Max participants input (jika on)
5. Save button (gold, full width)
6. Current availability summary cards

WAJIB:
- Integration dengan trainer_availability table
- Multiple time slots per day
- Time picker wheel
- Theme-aware
- Conflict detection
```
