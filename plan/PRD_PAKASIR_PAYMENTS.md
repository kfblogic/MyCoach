# PRD & Rencana — Pembayaran Pakasir (Top Up Poin, Booking Coach, Paket Sesi, Pencairan Trainer)

> Dokumen serah-terima untuk Claude/pengembang di perangkat lain. Ditulis 2026-09-20 dari pembacaan kode + probe produksi.
> **Status keseluruhan (2026-09-20, sesi lanjutan): pembekuan DICABUT** — pemilik meminta menyambungkan Pakasir sesuai rencana
> ini (Top Up + pembayaran booking). Proyek Pakasir baru **"MyCoach ID"** (slug `mycoach-id`, **mode Sandbox**, webhook →
> `https://udarzatkwekcxrzekbkn.supabase.co/functions/v1/pakasir-webhook`) sudah dibuat lewat browser. Kode: default slug diganti,
> webhook kini memverifikasi SEMUA jenis order (P0-1) — **belum di-deploy**. Urutan pemilik ada di `HANDOFF_HISTORY.md` §4.4.
> Tetap pegang prinsip: mode Production baru dinyalakan setelah seluruh matriks uji §6 lulus di Sandbox.
> Tanda: ✅ terverifikasi · ⚠️ ada tapi belum diuji/berisiko · ❌ belum ada / rusak di produksi · ❓ tidak diketahui (perlu dicek).

---
## 1. Ringkasan produk

MyCoach mempertemukan **customer** dengan **trainer (coach)**. Uang bergerak di tiga arah:

| Arah | Fitur | Penyedia | Status |
|---|---|---|---|
| Customer → platform | **Booking sesi** (bayar online, QRIS) | Pakasir | ⚠️ berjalan, tak pernah diuji end-to-end oleh QA |
| Customer → platform | **Beli Paket Sesi** (bundle 5/10 sesi) | Pakasir | ⚠️ kode di repo belum tentu = yang ter-deploy |
| Customer → platform | **Top Up Poin** (1 poin = Rp 1.000) | Pakasir | ❌ **rusak di produksi** (migration belum ter-apply + secret belum ada) |
| Platform → trainer | **Pendapatan sesi** (poin trainer, 1 poin = Rp 1) | internal (RPC) | ✅ diperbaiki & teruji SQL 2026-09-20 |
| Platform → trainer | **Pencairan (withdraw)** ke rekening bank | **manual oleh admin** (bukan Pakasir) | ⚠️ ada, transfer dilakukan manual |
| Platform → customer | **Refund uang** | — | ❌ belum ada (hanya refund kuota sesi paket) |

Pakasir dipakai sebagai **halaman pembayaran ter-host (QRIS only)**: server membuat URL `https://app.pakasir.com/pay/{slug}/{amount}?order_id=…&qris_only=1`,
app menampilkannya di WebView, Pakasir memanggil **webhook** saat lunas.

- Project slug: `mycoach-id` (env `PAKASIR_PROJECT_SLUG`, default sama; proyek "MyCoach ID" dibuat 2026-09-20, mode **Sandbox**, akun Pakasir `mycoachid`. Slug lama `vex-technology` tidak ada di akun ini.)
- API verifikasi: `GET https://app.pakasir.com/api/transactiondetail?project=&amount=&order_id=&api_key=` (butuh `PAKASIR_API_KEY`).
- Webhook Pakasir **tidak ditandatangani**. Body: `{amount, order_id, project, status, payment_method, completed_at}`.

## 2. Aktor & prefiks `order_id`

| Prefiks | Arti | Tabel terkait |
|---|---|---|
| `BOOK-<bookingId>` | pembayaran booking | `payments.booking_id` |
| `PACK-<packageSessionId>-<10hex>` | pembelian paket sesi | `payments.package_session_id`, `customer_package_session` |
| `TOPUP-<uuid>` | top up poin | `payments.customer_id` (kolom BELUM ada di produksi), `customer_points_history.ref` (BELUM ada) |

Pemetaan status Pakasir → `payments.status`: `completed|success`→`paid`; `pending|waiting`→`pending_payment`; `failed|cancelled|canceled`→`cancelled`; lainnya→`pending_payment`.

## 3. Komponen & status deploy (probe produksi 2026-09-20, anon key)

| Komponen | Di repo? | Deploy | Catatan |
|---|---|---|---|
| Edge `create-pakasir-payment` (booking) | ✅ sejak 2026-09-20 (snapshot produksi `8fc66ab` + versi aman belum ter-deploy) | ada (POST kosong→400) | Dipanggil dari `app/customer/booking/index.tsx:1122`, `app/customer/history/index.tsx:559`, `app/customer/bookings/index.tsx:227`. Sumber hanya di Supabase. **Ambil dulu**: `npx supabase@latest functions download create-pakasir-payment --project-ref udarzatkwekcxrzekbkn` lalu commit & audit. |
| Edge `create-pakasir-package-payment` | ✅ | ada (400) | `plan/QA_RESULTS/NEXT_STEPS.md` (28 Jul) menyebut perubahan repo **belum di-deploy**; versi ter-deploy saat ini ❓. |
| Edge `create-pakasir-topup-payment` | ✅ | ada (401 tanpa JWT) | Wajib JWT, `customer_id` harus = pemanggil, `points` integer 1..10000. Insert `payments` **akan gagal 500** sampai migration top up ter-apply. |
| Edge `pakasir-webhook` | ✅ | ada (200) | Versi ter-deploy ❓ (catatan lama: v5, 28 Jul). Verifikasi ke Pakasir HANYA untuk `TOPUP-`. |
| Edge `confirm-package-payment` | ✅ | ada (400) | Tanpa auth; membaca `payments.status` lalu mengaktifkan paket bila lunas. |
| Edge `book_with_points_or_package` | ✅ | ada (401) | Tidak dipanggil dari app (grep kosong); bayar-dengan-poin dimatikan (`canUseLoyalty = false` di `booking/index.tsx:657`). |
| Edge `create-midtrans-transaction`/`midtrans-webhook` | ✅ | 410 / 403 | Warisan Midtrans, sengaja dinonaktifkan. |
| RPC `customer_credit_topup(p_order_id)` | migration `customer_point_topup.sql` | ❓ | Anon→404 (RPC definer dicabut dari anon, jadi tak bisa disimpulkan); **tapi kolom yang dibutuhkannya tidak ada → migration belum ter-apply**. |
| RPC `trainer_submit_withdraw(p_points)` | migration `trainer_submit_withdraw_fix_amount.sql`, `trainer_withdraw_note_format.sql` | ✅ ter-apply (28 Jul) | fee Rp 10.000, min > 10.000 poin. |
| RPC `complete_booking_session` | `session_status_integrity.sql` | ✅ ter-apply 2026-09-20 | Kredit poin trainer; hanya customer pemilik, sekali. |
| Secret `PAKASIR_API_KEY` | — | ❌ **belum ada** (per `secrets list` terakhir) | Tanpa ini verifikasi top up fail-closed → poin tak dikredit (sengaja). |
| Secret `PAKASIR_PROJECT_SLUG` | — | default `mycoach-id` | ok |
| URL webhook di dashboard Pakasir | — | ❓ | Harus menunjuk `https://udarzatkwekcxrzekbkn.supabase.co/functions/v1/pakasir-webhook`. Verifikasi manual di dashboard Pakasir. |

### Nilai konfigurasi produksi (`payment_settings`, terbaca di admin `/settings/fees`)
Pajak **5%** · biaya layanan booking **Rp 5.000** · biaya layanan top up **Rp 2.000** · batas jarak **8 km**.
(Konstanta bawaan di kode: pajak 3,7% & biaya 22.000 pada `create-pakasir-package-payment` — hanya fallback bila `payment_settings` gagal dibaca.)
Contoh (admin `/settings/fees`, simulasi): harga sesi Rp 250.000 → pajak 12.500 + biaya 5.000 = **Rp 267.500**.

Data transaksi saat ini (admin, 2026-09-20): 12 transaksi masuk, lunas Rp 592.270; 4 permintaan penarikan menunggu, total Rp 335.000.

### Skema `payments` (yang dipakai kode)
`id, booking_id, package_session_id, method, status, subtotal_amount, tax_amount, service_fee, total_amount, provider, order_id, token, redirect_url, payment_type, provider_status, provider_raw, updated_at` (+ `customer_id` **belum ada**). Catatan penting: `payments` tidak punya `customer_id` sampai migration top up ter-apply — pernah bug: `select` kolom tak dikenal membuat PostgREST menolak seluruh query sehingga webhook menyimpulkan "payment not found".

## 4. Alur per fitur

### 4.1 Booking (customer → coach) — `app/customer/booking/index.tsx`
1. Customer pilih coach, jadwal (lead time 1 jam), tipe (Single/Couple/Group/Corporate; harga per tipe dari `trainer_availability.prices_by_type`), lokasi.
2. **Book Now** → `requireCustomerPin()` (PIN 4 digit; akun tanpa PIN lolos) → `validateSessionsOrThrow` (lead time, blok jadwal trainer).
3. Insert `bookings` (`sessions[].status = pending_confirmation`) **SEBELUM** bayar → panggil `create-pakasir-payment` dengan body `{booking_id, amount, subtotal, tax, service_fee, total, customer{…}}` → `redirect_url`.
4. `PaymentWebviewModal` menampilkan URL; selesai bila WebView menuju prefix finish (`DEEP_LINK_PREFIX`/`WEB_FINISH_PREFIX`) **atau modal ditutup** (selalu "verifikasi").
5. `app/payment/finish.tsx` mengarahkan `BOOK-` → `/customer/booking/result`.
6. Pakasir → webhook → `payments.status='paid'` → RPC `notify_trainer_new_booking_for` (notifikasi trainer, sekali berkat guard status sebelumnya).
7. Status **sesi** tetap `pending_confirmation` sampai trainer konfirmasi; tanpa konfirmasi auto-cancel T-30 menit (`pending_confirmation_auto_cancel.sql`).
8. Sesi selesai: trainer `waiting_customer_confirm` → customer konfirmasi (`complete_booking_session`) → poin trainer bertambah = harga sesi (1 poin = Rp 1).

### 4.2 Paket sesi — `booking/index.tsx:852` → `create-pakasir-package-payment`
Membuat `customer_package_session` (pending) + `payments` (`PACK-…`). Webhook `paid` → `is_active=true`, `remaining_sessions` terisi. Pemakaian paket: RPC `consume_package_session_and_create_booking` (booking tanpa bayar ulang, notifikasi trainer dari RPC). Pembatalan sesi mengembalikan 1 kuota (`cancel_booking_session`, `respond_cancel_request`). Batasan: paket hanya Single/Couple (`customer_package_session` lama).

### 4.3 Top Up Poin — `app/customer/point/topup/{index,details,result}.tsx`, `hooks/customer/usePointTopup.ts`
Nominal via keyboard numerik bawaan (permintaan eksplisit; jangan buat keypad gambar), maks 10.000 poin (= Rp 10.000.000) per transaksi. `details` → `requireCustomerPin()` → `create-pakasir-topup-payment {customer_id, points}` → URL Pakasir di WebView → `result` memantau `payments` (poll + realtime). Total = `points × 1000 + topup_service_fee`. Webhook `TOPUP-`: cek `amount == payments.total_amount`, **verifikasi ulang ke Pakasir**, lalu `customer_credit_topup(order_id)` (idempoten: ledger `on conflict (ref) do nothing` sebelum menambah `customer.points`).

### 4.4 Pendapatan & pencairan trainer
Poin trainer = rupiah (1:1). Kredit per sesi oleh `complete_booking_session` (harga per tipe → fallback harga kategori). Pencairan: `app/trainer/withdraw/index.tsx` → PIN trainer 6 digit → `trainer_submit_withdraw(p_points)` (kurangi `trainer.total_points`, catat `trainer_points_history`, insert `trainer_withdraw_requests`, nominal transfer = poin − Rp 10.000). Admin (`dashboard.mycoachid.com` → Transaksi → Transaksi Keluar) menyetujui/menolak; **transfer bank dilakukan manual** di luar sistem. Rekening: `trainer_bank_accounts` (multi-akun, migration `trainer_bank_accounts_multi.sql` — status apply ❓).

## 5. Temuan keamanan & risiko (urut prioritas)

**P0 — sebelum Pakasir dibuka kembali**
1. **Webhook booking & paket tidak diverifikasi ke Pakasir.** Siapa pun yang tahu/menebak `order_id` dapat POST `status: completed` → booking ditandai lunas (memicu notifikasi trainer) dan **paket sesi aktif gratis** (`is_active=true`, kuota terisi). Hanya `TOPUP-` yang diverifikasi. *Perbaikan*: jalankan `verifyWithPakasir()` untuk SEMUA jenis, bandingkan `amount` dengan `payments.total_amount`, dan tolak bila `PAKASIR_API_KEY` kosong (fail-closed).
2. **`create-pakasir-payment` — DIAUDIT 2026-09-20 (snapshot produksi kini di repo, commit `8fc66ab`): tidak aman.** (a) **Tanpa autentikasi user**: siapa pun dengan anon key bisa membuat pembayaran untuk `booking_id` mana pun; (b) **tidak ada cek kepemilikan booking**; (c) **seluruh nominal dipercaya dari klien** — `amount` (dipakai untuk URL Pakasir) dan `total` (disimpan) bisa Rp 1 untuk booking Rp 250.000, dan URL Pakasir bisa berbeda dari `total_amount`; (d) payment pending lama dipakai ulang tanpa memeriksa nominal; (e) tidak menolak booking yang sudah lunas. Kombinasi dengan webhook yang tidak memverifikasi nominal untuk `BOOK-` (P0-1) berarti booking bisa 'lunas' dengan Rp 1. *Perbaikan sudah ditulis di `supabase/functions/create-pakasir-payment/index.ts` (JWT + kepemilikan + hitung ulang subtotal/pajak/biaya dari DB + reuse hanya bila nominal sama + tolak yang sudah lunas) — BELUM di-deploy (Pakasir dibekukan) dan belum dijalankan di Deno; catatan: total server bisa berbeda beberapa rupiah dari yang ditampilkan UI bila pembulatan berbeda → tampilkan `computed` dari respons.*
3. **`PAKASIR_API_KEY` belum diset** → top up tidak pernah mengkredit (aman tapi fitur mati). Setelah diset, verifikasi ulang seluruh rute.
4. **Migration top up belum ter-apply** (`payments.customer_id`, `customer_points_history.ref`, RPC). Top up gagal 500 saat insert.
5. **Webhook tanpa autentikasi.** Tambahkan token rahasia di URL webhook (dikonfigurasi di dashboard Pakasir, mis. `?k=<random>`), bandingkan konstan-waktu; log percobaan gagal ke `error_log`.

**P1**
6. `confirm-package-payment` tanpa auth (hanya membaca status `payments`; mengaktifkan paket bila `paid`) — wajibkan JWT + kepemilikan.
7. Booking dibuat SEBELUM bayar → booking yatim `pending_payment`. Belum ada job kedaluwarsa yang membatalkan/menghapus booking belum lunas & melepas slot (`notify_customer_on_payment_expired` hanya notifikasi). Perlu `pg_cron`/edge job + kebijakan (mis. 30 menit).
8. Tidak ada **rekonsiliasi** (job yang membandingkan `payments` pending dengan `transactiondetail` Pakasir untuk webhook yang hilang).
9. **Refund poin** (`customer_refund_for_booking`, klaim sekali per booking): sejak 2026-09-20 wajib ada sesi `cancelled`; rasio tetap harga/100 poin (10x nilai 1 poin = Rp 1.000) — putuskan sebelum poin bisa dipakai membayar. Tidak ada **refund uang** (pembatalan hanya mengembalikan kuota paket; booking online yang dibatalkan tidak dikembalikan dananya). Perlu kebijakan + alur admin.
10. Tarik dana: transfer manual → tidak ada jejak audit bahwa transfer sudah dilakukan selain status admin. Pertimbangkan bukti transfer (upload) & tanggal.
11. Pajak 5% & biaya layanan: belum ada pencatatan akuntansi (pendapatan platform vs kewajiban pajak). Butuh keputusan bisnis.

**P2**: WebView finish detection bergantung pada URL (fallback: modal ditutup → verifikasi); `finish.tsx` masih berkomentar/nama Midtrans; layar `/customer/package/result` membaca tabel lama `package_payments`.

## 6. Matriks uji (SEMUA belum dijalankan kecuali yang bertanda ✅)

Prasyarat: akun uji customer+trainer (`scripts/loadtest/provision_accounts.mjs`, dijalankan pemilik dengan service key), Pakasir mode sandbox/nominal kecil, PAKASIR_API_KEY terpasang.

| ID | Skenario | Diharapkan | Status |
|---|---|---|---|
| T1 | Top up 1 poin (Rp 1.000+2.000) sukses bayar | `payments.paid`, `customer.points +1`, 1 baris ledger `ref=order_id`, layar result "berhasil" | ❌ belum |
| T2 | Webhook top up dikirim 2× (retry) | poin bertambah sekali (idempoten) | ❌ |
| T3 | Webhook top up palsu tanpa bayar | tidak dikredit (verifikasi Pakasir gagal) | ❌ |
| T4 | Webhook top up dengan `amount` beda | ditolak "amount mismatch" | ❌ |
| T5 | Top up 10.001 poin / non-integer / `customer_id` orang lain | 400/403 | ❌ |
| T6 | Top up tanpa PIN benar | tidak lanjut | ❌ |
| B1 | Booking online: bayar → status | `payments.paid`, notif trainer sekali, sesi tetap pending_confirmation | ❌ |
| B2 | Webhook booking palsu (order_id tebakan) | **harus ditolak** setelah perbaikan P0-1 | ❌ (saat ini LOLOS — celah) |
| B3 | Klien memalsukan `amount` di `create-pakasir-payment` | server pakai harga DB | ❌ (SAAT INI LOLOS di produksi; versi aman belum ter-deploy) |
| B4 | Tutup WebView sebelum bayar | booking tetap pending, tidak lunas, slot dilepas setelah kedaluwarsa | ❌ |
| B5 | Bayar lalu tutup app | webhook tetap menandai lunas; buka app → status benar | ❌ |
| B6 | Trainer konfirmasi → mulai → selesai → customer konfirmasi | poin trainer +harga sesi, sekali | ✅ (SQL, 2026-09-20: `scripts/sql/test_money_and_chat.sql` 9/9) ; device ❌ |
| P1 | Beli paket 5 sesi lunas | paket aktif, kuota 5 | ❌ |
| P2 | Webhook paket palsu | ditolak (setelah P0-1) | ❌ (saat ini LOLOS) |
| P3 | Pakai paket → booking tanpa bayar | kuota −1; batal → +1 sekali | ❌ |
| W1 | Trainer withdraw > saldo / ≤ Rp 10.000 / tanpa rekening | error sesuai | ❌ |
| W2 | Withdraw sah → admin setujui/tolak | saldo & status konsisten; tolak mengembalikan poin? (❓ cek perilaku) | ❌ |
| W3 | 2 permintaan withdraw bersamaan | tidak saldo negatif (`for update`) | ❌ |
| C1 | Konkurensi 100 user booking+chat | 0 error 5xx, tidak ada pesan hilang | ❌ (`write_sim.mjs` siap) |

## 7. Rencana pengerjaan (setelah pemilik mengizinkan Pakasir dibuka)

**Fase 0 — Persiapan (tanpa risiko uang)**
- ✅ `create-pakasir-payment` sudah di-download & diaudit (lihat P0-2); versi aman ada di repo, tinggal ditinjau, diuji di Deno/sandbox Pakasir, lalu di-deploy pemilik.
- Bandingkan versi ter-deploy vs repo untuk `pakasir-webhook`, `create-pakasir-package-payment`, `create-pakasir-topup-payment` (download & diff).
- Konfirmasi ke pemilik: apa yang berubah di Pakasir (slug/API/format webhook/biaya)? Sesuaikan konstanta.

**Fase 1 — Menutup celah (P0)**
- Webhook: verifikasi Pakasir untuk semua `order_id`, cocokkan nominal, fail-closed, token rahasia di URL, log ke `error_log`.
- `create-pakasir-payment`: hitung ulang total dari DB, JWT + kepemilikan.
- `confirm-package-payment`: JWT + kepemilikan.
- Set `PAKASIR_API_KEY` (**pemilik** yang mengetik di Supabase secrets).
- Apply `customer_point_topup.sql` (pemilik menjalankan; CLI produksi diblokir untuk agen).
- Redeploy 4 fungsi (pemilik).

**Fase 2 — Uji nominal kecil (butuh pemilik & akun uji)**: T1–T6, B1–B5, P1–P3 dengan Rp kecil; catat hasil di `plan/QA_RESULTS_2026-09/`.

**Fase 3 — Ketahanan**: job kedaluwarsa booking `pending_payment`, rekonsiliasi harian, alert (mis. push admin) untuk webhook gagal/ambigu, dashboard admin "pembayaran janggal".

**Fase 4 — Keuangan**: kebijakan refund, bukti transfer withdraw, pencatatan pajak/pendapatan, laporan bulanan admin.

**Fase 5 — Fitur tertunda**: bayar dengan poin (`canUseLoyalty`), paket Group/Corporate, layar hasil paket memakai `payments`, bersihkan sisa Midtrans (`finish.tsx`, `create-midtrans-transaction`, tabel `package_payments`).

## 8. Kriteria selesai (Definition of Done)
- Semua ID uji di §6 lulus dengan bukti (screenshot/log SQL) tercatat.
- Tidak ada jalur di mana `payments.status='paid'` tanpa konfirmasi Pakasir yang terverifikasi.
- Tidak ada jalur kredit poin/paket dua kali untuk satu `order_id`.
- Secret & webhook terpasang dan terdokumentasi; rotasi kunci dilakukan.
- Dokumentasi `context*.md`, `agents.md`, `design.md`, `CLAUDE.md` diperbarui (aturan proyek).

## 9. Pertanyaan terbuka untuk pemilik
1. Apa yang berubah dari sisi Pakasir (API, webhook, biaya, mode sandbox)? Kapan boleh dilanjutkan?
2. Nilai pajak 5% & biaya layanan: dasar hukum/akuntansinya? Apakah harus muncul di struk?
3. Kebijakan refund uang untuk pembatalan (customer/trainer) & sengketa (`booking_complaints`).
4. Batas waktu bayar (kedaluwarsa) untuk booking online?
5. Apakah pencairan trainer perlu diotomatiskan (mis. Pakasir/bank API) atau tetap manual?
