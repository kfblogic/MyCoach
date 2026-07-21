# PLAN: Verify Your ID Screen

## FIGMA REFERENCE
- `Figma_Trainer/Profile/Verify Your ID.png`
- `Figma_Trainer/Profile/Verify Your ID-1.png`
- `Figma_Trainer/Profile/Verify Your ID-2.png`
- `Figma_Trainer/Profile/Verify Your ID-3.png`
- `Figma_Trainer/Profile/Verify Your ID-4.png`
- `Figma_Trainer/Profile/Verify Your ID-5.png`
- `Figma_Trainer/Profile/Verify Your ID-6.png`

## SCREEN PURPOSE
Multi-step identity verification flow. Trainer upload KTP dan foto wajah untuk verifikasi akun.

## NAVIGATION CONTEXT
- **Masuk dari:** Profile → Verify Identity
- **Route:** `/trainer/profile/verify`
- **Keluar ke:** Profile (after submit)

## VISUAL DESIGN SPECS

### Flow (7 screens)
1. **Verify Your ID.png**: Intro — "Verify your identity to unlock all features"
2. **Verify Your ID-1.png**: Step 1 — Upload KTP/ID Card (front)
3. **Verify Your ID-2.png**: Step 2 — Upload KTP/ID Card (back)
4. **Verify Your ID-3.png**: Step 3 — Face scan instruction / selfie guide
5. **Verify Your ID-4.png**: Step 4 — Face scan / take selfie
6. **Verify Your ID-5.png**: Step 5 — Verification in progress / loading
7. **Verify Your ID-6.png**: Step 6 — Success / submitted

### Warna
- Dark-only
- Gold accent untuk tombol dan progress
- Green untuk success
- Amber untuk pending

## COMPONENT TREE
```
VerifyIDScreen (multi-step)
├── ProgressBar (steps 1-5)
├── Per-step content:
│   ├── Intro: illustration + "Why verify?" + "Start" button
│   ├── ID Front: camera/gallery + preview
│   ├── ID Back: camera/gallery + preview
│   ├── Face Guide: illustration face position guide
│   ├── Face Scan: camera selfie + capture
│   ├── Processing: loading animation
│   └── Success: checkmark + "Verification Submitted" + "Back to Profile"
└── Navigation: Back + Next/Submit
```

## EXISTING FILE
`app/trainer/profile/verify/index.tsx`, `app/trainer/profile/verify/data/index.tsx`, `app/trainer/profile/verify/data/scanId.tsx`, `app/trainer/profile/verify/data/scanFace.tsx`

## IMPLEMENTATION PROMPT
```
Buat ulang screen Verify Your ID (7-step flow) sesuai Figma_Trainer/Profile/Verify Your ID.png hingga -6.

VERIFICATION FLOW — 7 STEPS:

STEP 1 (Verify Your ID.png) — INTRO:
- Large illustration (shield/verify icon) 100x100
- Title "Verify Your Identity" putih bold
- List of benefits (icon + text):
  * "Access all features" 
  * "Build trust with customers"
  * "Get priority support"
- "Start Verification" gold button

STEP 2 (Verify Your ID-1.png) — UPLOAD KTP FRONT:
- Instruction: "Upload the front of your ID card"
- Example image placeholder
- Camera/gallery button
- Uploaded preview with retake option
- Progress indicator (1/5)

STEP 3 (Verify Your ID-2.png) — UPLOAD KTP BACK:
- Same as step 2 but for back side
- Progress (2/5)

STEP 4 (Verify Your ID-3.png) — FACE SCAN GUIDE:
- Illustration face in oval guide
- Instructions:
  * "Place your face in the frame"
  * "Good lighting"
  * "No glasses/sunglasses"
- "Continue" button
- Progress (3/5)

STEP 5 (Verify Your ID-4.png) — FACE SCAN:
- Camera preview with oval frame overlay
- Face detected indicator (green)
- Auto-capture when face is in position
- Manual capture button
- Progress (4/5)

STEP 6 (Verify Your ID-5.png) — PROCESSING:
- Loading animation
- "Verifying your documents..."
- Estimated time
- Progress (5/5)

STEP 7 (Verify Your ID-6.png) — SUCCESS:
- CheckCircleIcon 80x80 green
- "Verification Submitted" bold
- "Your documents are being reviewed. This usually takes 1-2 business days."
- "Back to Profile" gold button

WAJIB:
- Step progress indicator di atas (5 steps linear)
- expo-image-picker untuk upload KTP
- expo-camera untuk face scan
- Supabase Storage untuk upload images
- Navigation: back/next per step
- Data dikirim ke verifications table
- Theme-aware (dark-only untuk auth flow)
```
