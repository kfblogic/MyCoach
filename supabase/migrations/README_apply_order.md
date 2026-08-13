# Urutan Apply Migrasi Panel Admin

## Cara yang dianjurkan: tujuh berkas `ADMIN_BAGIAN_*`

SQL Editor Supabase menjalankan satu Run sebagai SATU transaksi. Berkas
`ADMIN_PANEL_ALL_IN_ONE.sql` pernah dijalankan dan **tidak menyisakan satu pun
perubahan** — satu pernyataan ditolak, seluruh 1196 barisnya ikut di-rollback,
tanpa jejak selain pesan error yang lewat begitu saja.

Karena itu isinya dipecah jadi tujuh berkas yang dijalankan satu per satu:

| Urutan | Berkas | Isi |
|---|---|---|
| 0 | `ADMIN_BAGIAN_0_KOLOM_HILANG.sql` | **jalankan paling dulu** — `customer.locations` + `payment_settings.topup_service_fee`, dua kolom yang sudah dipakai kode berjalan tapi tidak pernah ada di database |
| 1 | `ADMIN_BAGIAN_1_FONDASI_DAN_HAK_AKSES.sql` | `is_admin()`, hak baca, hak tulis, akses storage |
| 2 | `ADMIN_BAGIAN_2_STATUS_AKUN_DAN_AUDIT.sql` | kolom blokir/tangguh + tabel log audit |
| 3 | `ADMIN_BAGIAN_3_IKON_KATEGORI.sql` | `icon_key`/`icon_url` + bucket `category-icons` |
| 4 | `ADMIN_BAGIAN_4_MODERASI.sql` | komplain, penandaan chat, sembunyikan konten, pustaka gerakan |
| 5 | `ADMIN_BAGIAN_5_KEUANGAN_DAN_BROADCAST.sql` | policy paket, index, broadcast notifikasi |
| 6 | `ADMIN_BAGIAN_6_KONTEN_DAN_DASHBOARD.sql` | dokumen legal, FAQ, kolom sosial, RPC statistik |
| 7 | `ADMIN_BAGIAN_7_POPUP_EVENT.sql` | tabel `app_events` + bucket `event-images` |

Bagian 1 harus lebih dulu — `is_admin()` dipakai policy di semua bagian
sesudahnya. Selain itu tiap bagian berdiri sendiri, jadi kalau satu bagian
gagal, bagian lain yang sudah masuk tetap aman.

Setelah tiap Run, baca panel **Results/Logs**. Bagian yang sengaja dilewati
menulis baris berawalan `LEWAT:` — itu bukan kegagalan. Yang perlu dilaporkan
adalah pesan `ERROR`.

`ADMIN_PANEL_ALL_IN_ONE.sql` tetap ada dan isinya identik, untuk environment
yang punya akses `psql` (di sana kegagalan satu berkas tidak menghapus yang lain
karena tiap pernyataan bisa di-commit sendiri).

## Berkas per-fitur (referensi)

15 berkas asli, ditulis untuk rombak total panel admin. Urutannya penting: yang
di bawah bergantung pada `is_admin()` yang didefinisikan ulang oleh berkas
pertama.

Semua berkas idempoten — aman dijalankan ulang.

## Sebelum menjalankan apa pun

Jalankan query audit di [`README_live_state_2026-08.md`](README_live_state_2026-08.md)
dan tempel hasilnya ke sana. Skema dasar ~40 tabel tidak pernah ter-track di
repo mana pun; snapshot itu satu-satunya ground truth yang ada.

Lalu, sekali saja:

```bash
supabase db dump --schema public -f supabase/migrations/0000_baseline_schema.sql
```

## Urutan

| # | Berkas | Isi | Wajib sebelum |
|---|---|---|---|
| 1 | `admin_rls_readonly_baseline.sql` | Definisi ulang `is_admin()` + policy baca admin 50 tabel | semua |
| 2 | `admin_rls_write_policies.sql` | Policy tulis admin 18 tabel | 3–15 |
| 3 | `admin_storage_policies.sql` | Baca bucket privat | — |
| 4 | `profiles_account_status.sql` | Kolom blokir/tangguh/hapus + `is_active_user()` | 9, 14 |
| 5 | `admin_audit_log.sql` | Tabel jejak aksi + RPC `log_admin_action` | — |
| 6 | `verifications_admin_review.sql` | Hak admin approve/reject KYC | — |
| 7 | `service_categories_icon.sql` | `icon_key` + `icon_url` + backfill 22 kategori + bucket | — |
| 8 | `booking_complaints.sql` | Skema komplain (dipindah dari luar folder) | 9 |
| 9 | `booking_complaints_admin_resolution.sql` | Kolom resolusi + policy UPDATE pertama | — |
| 10 | `packages_admin_crud.sql` | Policy paket + index halaman keuangan | — |
| 11 | `conversations_admin_flagging.sql` | Penandaan + trigger read-only admin | — |
| 12 | `moderation_columns.sql` | `hidden_at` ulasan & komentar, status moderasi video | — |
| 13 | `exercises_admin_crud.sql` | CRUD pustaka gerakan | — |
| 14 | `notifications_admin_broadcast.sql` | Broadcast + RPC fan-out | — |
| 15 | `legal_documents_and_faqs.sql` | Dokumen legal + FAQ + hapus log error | — |
| 16 | `admin_dashboard_stats.sql` | RPC statistik dashboard | — |
| 17 | `site_profile_social_alignment.sql` | Kolom sosial yang benar-benar dirender footer | — |

Berkas 8 sudah pernah dijalankan manual sebelumnya di sebagian environment;
`create table if not exists` membuatnya aman diulang.

## Setelah apply

```bash
cd Web-MyCoach
node scripts/rls-check.mjs
```

Harus keluar dengan kode 0. Skrip itu menguji ulang persis kelas kebocoran yang
sudah pernah terjadi di proyek ini (lihat `rls_hardening_customer_data.sql`).

## Deploy edge function

```bash
supabase functions deploy admin-set-user-status
supabase functions deploy admin-review-verification
supabase secrets set RESEND_API_KEY=...
```

Tanpa yang pertama, tombol blokir dan tangguhkan di panel gagal. Function itu
yang memanggil `auth.admin.signOut(uid, 'global')`; tanpanya, memblokir
seseorang tidak mengakhiri sesi yang sedang berjalan.

Yang kedua memproses approve/reject KYC dan mengirim keputusannya ke trainer.
`RESEND_API_KEY` sudah dipakai `send-health-assessment` dan `send-pin-reset-otp`,
jadi kemungkinan besar sudah terpasang; tanpa itu notifikasi in-app tetap
terkirim tapi emailnya tidak, dan panel akan mengatakannya terus terang.

## Yang masih menunggu snapshot `pg_policies`

`moderation_columns.sql` sengaja TIDAK mengubah policy SELECT milik customer
pada `training_feedbacks` dan `trainer_video_comments`. Idealnya keduanya
mendapat `and hidden_at is null` supaya penyembunyian ditegakkan database, bukan
hanya oleh query aplikasi. Itu belum dilakukan karena isi policy-nya tidak ada
di repo, dan mengubah policy yang belum pernah dibaca bisa memutus akses baca
customer yang sekarang berjalan normal.

Setelah snapshot ada, tulis ALTER-nya berdasarkan definisi asli — bukan tebakan.
