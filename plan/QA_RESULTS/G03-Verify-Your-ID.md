# G3 — Verify Your ID (belum pernah live-tested sebelumnya)

Tanggal uji: 29 Jul 2026
Device trainer: `127.0.0.1:16384` (MuMu, 900x1600) — akun VEXORA

Acuan Figma: `Figma_Trainer/Profile/Verify Your ID.png` s/d `-6.png`
Kode: `app/trainer/profile/verify/`, `components/verify/VerifyDataBase.tsx`, `CaptureScreen.tsx`,
`lib/verify/faceScanValidation.ts`

## Prasyarat & keputusan

Akun VEXORA sebelumnya berstatus `approved` (form terkunci by design). Atas persetujuan user, status
di-reset sementara via SQL (`verifications.status` → `empty`) untuk membuka form, diuji, lalu **dikembalikan
ke `approved`** di akhir sesi. Snapshot baris sebelum reset diambil dulu — semua kolom data (`nik`, `birth_date`,
`ktp_path`, dst) sudah `null` dari awal, jadi tidak ada risiko kehilangan data asli. Setelah pengujian, dikonfirmasi
tidak ada baris data yang tertulis (submit terakhir gagal karena foto wajah belum lolos validasi), sehingga restore
hanya perlu `status = 'approved'` — diverifikasi live: Home & Akun kembali menampilkan "Account Verified" (hijau).

**Insiden teknis selama sesi**: setelah reset SQL, dilakukan force-stop + relaunch app untuk membuang cache
module-level `useVerificationStatus` (lihat context.md) — sempat membuat app stuck layar hitam permanen karena
`adb reverse tcp:8081 tcp:8081` belum di-set ulang setelah force-stop (Metro dev server tidak reachable, error
"Unable to load script" di logcat). Diperbaiki dengan `adb reverse` ulang. Dicatat di sini karena force-stop app
dev-client berisiko sama tiap kali dipakai untuk membuang cache serupa di sesi mendatang.

## Perbandingan ke Figma

| Elemen | Figma | Implementasi | Match |
|---|---|---|---|
| Hub status (`profile/verify/index.tsx`) | — | tampil "Verify your identity" + card "ID card & Selfie" unlocked saat status empty | ✅ |
| Urutan field form | Full Name→NIK→Place of Birth→Date of Birth→Gender→Street Address→RT/RW→Village→City→Province→Postal Code | persis sama urutan | ✅ |
| Field Age | ada di Figma lama, tapi diputuskan dihapus (dihitung otomatis dari DOB) | tidak ada input Age (sesuai keputusan sebelumnya) | ✅ deviasi disengaja, sudah didokumentasikan |
| Gender pill ♂/♀ | ada | ada, gold border saat terpilih | ✅ |
| Date picker default | — | default ~20 tahun lalu (2000-01-01 muncul saat tap pertama) | ✅ sesuai dokumentasi |
| Validasi wajib-isi | — | inline per-field ("... wajib diisi") + popup `AppAlert` "Gagal" saat submit dengan field kosong | ✅ |
| Scan Your ID | live-camera-overlay custom (Figma) | native camera app (`launchCameraAsync`) + layar preview app sendiri (frame custom + Retake/Use this) — **deviasi disengaja, sudah didokumentasikan** | ✅ (sesuai keputusan, bukan gap baru) |
| Scan Face | live-camera-overlay custom (Figma) | sama pola: native camera + `validateFaceCapture` | ✅ |
| Validasi wajah gagal | — | popup "Foto Belum Sesuai" dengan alasan spesifik ("Wajah tidak terdeteksi...") | ✅ **pertama kali terverifikasi live di flow ini** (sebelumnya cuma via avatar-picker) |
| Submit tanpa foto wajah | — | ditolak, popup "Gagal — Foto wajah belum diambil." | ✅ |
| Progress bar 3-segmen terpisah / layar "Upload Guidelines" | ada di Figma | tidak dibangun — hub status existing dipertahankan | deviasi disengaja, sudah didokumentasikan di context.md |

## Uji fungsional

| Uji | Hasil |
|---|---|
| Hub → status `empty` → card "ID card & Selfie" unlocked, tanpa teks status | ✅ |
| Tap card → masuk form `VerifyDataBase` | ✅ |
| Submit form kosong → validasi inline + popup Gagal | ✅ semua field required ke-flag |
| Isi semua field teks (Full Name, NIK, Place of Birth, DOB via date-picker, Gender, Address, RT, RW, Village, City, Province, Postal Code) | ✅ tersimpan di state form, tidak hilang saat scroll |
| Tap "Scan Your ID" → native camera terbuka → capture → preview Retake/Use this → "Use this" | ✅ kembali ke form, badge centang hijau muncul di tombol, section "Preview" render foto KTP + label "Tap to retake" |
| Tap "Scan Face" → native camera → capture (tanpa wajah asli, kamera virtual MuMu abu-abu polos) | ✅ `validateFaceCapture` menolak dengan pesan spesifik "Wajah tidak terdeteksi — pastikan wajah terlihat jelas menghadap kamera." — foto tidak diterima |
| Submit dengan ID captured tapi Face belum lolos | ✅ ditolak, popup "Foto wajah belum diambil." |

## Temuan

Tidak ada temuan bug. Semua elemen form, validasi, dan alur kamera bekerja sesuai desain & dokumentasi
existing. Poin penting: sesi ini **menutup gap "belum diverifikasi" lama** — `context.md` sebelumnya mencatat
validasi wajah "sudah dikonfirmasi live sebelumnya lewat jalur avatar-picker" tapi **belum pernah dicoba di flow
Verifikasi Akun asli** karena akun test selalu `approved`. Sekarang terkonfirmasi identik & berfungsi di kedua
tempat.

## Hal yang tidak bisa dites

- **Submit sukses penuh (status → `pending`)**: tidak bisa dicapai karena emulator MuMu tidak punya kamera
  fisik dengan wajah asli — kamera virtualnya cuma menghasilkan frame abu-abu polos, yang oleh desain justru
  benar ditolak `validateFaceCapture`. Untuk menguji submit sukses sampai status DB berubah, perlu device
  fisik dengan kamera asli atau file foto wajah asli yang di-push ke galeri lalu dipilih (tapi tombol Scan Face
  di sini memaksa jalur kamera langsung, bukan `launchImageLibraryAsync`, jadi push-ke-galeri tidak akan
  terpakai — perlu device fisik).
- Reject-state (status pending/rejected dengan alasan admin) — tidak diuji, di luar scope "buka form kosong".
