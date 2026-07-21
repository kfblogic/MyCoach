# PLAN: Health Assessment Screens

## FIGMA REFERENCE
- `Figma_Trainer/Bookings/Health Assesment.png`
- `Figma_Trainer/Bookings/Health Assesment-1.png`
- `Figma_Trainer/Bookings/Health Assesment-2.png`
- `Figma_Trainer/Bookings/Health Assesment-3.png`
- `Figma_Trainer/Bookings/Health Assesment-4.png`
- `Figma_Trainer/Bookings/Health Assesment-5.png`
- `Figma_Trainer/Bookings/Health Assesment Succesful.png`

## SCREEN PURPOSE
Multi-step health assessment form untuk customer sebelum memulai sesi. Trainer melihat hasilnya di screen ini.

## NAVIGATION CONTEXT
- **Masuk dari:** Schedule → Start Session → Health Check
- **Keluar ke:** Finish/Training screen

## IMPLEMENTATION PROMPT
```
Buat screen Health Assessment multi-step sesuai Figma_Trainer/Bookings/Health Assesment.png hingga -5 dan success.

STEP-BY-STEP FORM (6 steps):

Step 1 (Health Assesment.png): 
- "Health Assessment" title
- Introduction text
- "Start Assessment" button

Step 2 (Health Assesment-1.png):
- PAR-Q questions (Yes/No)
- Questions about: heart condition, chest pain, dizziness, bone/joint problems, medication
- Each: question text + Yes/No toggle

Step 3 (Health Assesment-2.png):
- Lifestyle questions: smoking, alcohol, exercise frequency
- Multiple choice options

Step 4 (Health Assesment-3.png):
- Medical conditions checklist
- Scrollable list of conditions

Step 5 (Health Assesment-4.png):
- Goals & limitations
- Text input for goals
- Text input for limitations/injuries

Step 6 (Health Assesment-5.png):
- Review summary
- All answers displayed
- "Submit" button

Success (Health Assesment Succesful.png):
- CheckCircleIcon green
- "Assessment Complete"
- "View Full Report" button
- "Start Session" button

WAJIB:
- Progress indicator (step dots, gold for completed)
- Back/Next navigation
- Data disimpan di health_assessment table
- Theme-aware
- Validasi setiap step sebelum lanjut
```
