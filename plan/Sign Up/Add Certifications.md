# PLAN: Add Certifications Screen

## FIGMA REFERENCE
`Figma_Trainer/Sign Up/Add Certifications.png`

## SCREEN PURPOSE
Upload sertifikat/izin trainer sebagai bagian dari registrasi atau profil.

## NAVIGATION CONTEXT
- **Masuk dari:** Registrasi atau Profile → Certificates
- **Keluar ke:** Next step atau kembali ke profile

## IMPLEMENTATION PROMPT
```
Buat screen Add Certifications sesuai Figma_Trainer/Sign Up/Add Certifications.png.

Layout:
1. Header: back + "Add Certifications" title
2. List sertifikat yang sudah diupload (card-style):
   - Nama sertifikat
   - File name
   - Status (verified/pending)
   - Delete button
3. "Add Certificate" button:
   - Dashed border box
   - Upload icon
   - Tap → document picker
4. Upload format: PDF / Image
5. Save button bottom

WAJIB:
- Document picker (expo-document-picker)
- Upload progress indicator
- Preview sertifikat (image/pdf)
- Hapus dengan konfirmasi
```
