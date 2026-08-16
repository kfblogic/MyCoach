// scripts/logic-check.test.mjs
//
// Uji logika murni yang salahnya tidak kelihatan di layar sampai terlambat.
//
// Tanpa framework: Node 22 menjalankan TypeScript langsung lewat
// --experimental-strip-types, dan `node:test` + `node:assert` sudah ada di
// dalam Node. Jalankan: npm test
//
// Yang diuji hanya modul TANPA impor — begitu sebuah modul menyeret klien
// Supabase atau React Native, ia tidak bisa dimuat di luar aplikasi.
import { test } from "node:test";
import assert from "node:assert/strict";

import { blocksSlot } from "../lib/booking/slotConflict.ts";
import {
  isMissingSchemaError,
  queryWithFallback,
  isDegraded,
} from "../lib/db/gracefulQuery.ts";
import { formatChatTime } from "../lib/formatChatTime.ts";

// ── blocksSlot ───────────────────────────────────────────────────────────────
// Salah di sini artinya customer memesan jam yang sudah dipakai trainer, atau
// sebaliknya jam yang sebenarnya bebas ditandai penuh.

test("sesi batal dan selesai melepaskan jamnya", () => {
  assert.equal(blocksSlot("cancelled"), false);
  assert.equal(blocksSlot("cancel_pending"), false);
  assert.equal(blocksSlot("completed"), false);
});

test("sesi hidup memegang jamnya", () => {
  for (const s of ["pending_confirmation", "upcoming", "in_progress", "waiting_customer_confirm"]) {
    assert.equal(blocksSlot(s), true, `${s} seharusnya memegang jam`);
  }
});

test("status kosong atau tak dikenal dianggap memegang jam", () => {
  // Fail-safe: lebih baik menolak satu jam yang sebenarnya bebas daripada
  // menjual jam yang sudah terpakai.
  assert.equal(blocksSlot(undefined), true);
  assert.equal(blocksSlot(null), true);
  assert.equal(blocksSlot(""), true);
  assert.equal(blocksSlot("status_baru_yang_belum_ada"), true);
});

// ── isMissingSchemaError ─────────────────────────────────────────────────────
// Terlalu longgar = kegagalan asli (RLS, jaringan) tersembunyi di balik
// fallback. Terlalu ketat = layar kosong yang seharusnya bisa diselamatkan.

test("mengenali kolom dan tabel yang belum ada", () => {
  assert.equal(isMissingSchemaError({ code: "42703" }), true);
  assert.equal(isMissingSchemaError({ code: "PGRST204" }), true);
  assert.equal(isMissingSchemaError({ code: "PGRST205" }), true);
  assert.equal(
    isMissingSchemaError({ message: "column service_categories.icon_key does not exist" }),
    true
  );
  assert.equal(
    isMissingSchemaError({ message: "Could not find the table 'public.app_events' in the schema cache" }),
    true
  );
});

test("TIDAK menelan kegagalan yang bukan soal skema", () => {
  assert.equal(isMissingSchemaError(null), false);
  assert.equal(isMissingSchemaError({ code: "42501", message: "permission denied for table profiles" }), false);
  assert.equal(isMissingSchemaError({ message: "JWT expired" }), false);
  assert.equal(isMissingSchemaError({ message: "new row violates row-level security policy" }), false);
  assert.equal(isMissingSchemaError({ message: "Failed to fetch" }), false);
});

// ── queryWithFallback ────────────────────────────────────────────────────────

const ok = (data) => () => Promise.resolve({ data, error: null });
const fail = (error) => () => Promise.resolve({ data: null, error });

test("query yang berhasil dipakai apa adanya, fallback tidak dijalankan", async () => {
  let fallbackDipanggil = false;
  const res = await queryWithFallback(
    "uji.sukses",
    ok([{ id: 1 }]),
    () => {
      fallbackDipanggil = true;
      return Promise.resolve({ data: [], error: null });
    }
  );
  assert.deepEqual(res.data, [{ id: 1 }]);
  assert.equal(res.degraded, false);
  assert.equal(fallbackDipanggil, false);
});

test("kolom hilang memicu fallback dan hasilnya terpakai", async () => {
  const res = await queryWithFallback(
    "uji.kolom-hilang",
    fail({ code: "42703", message: "column x.y does not exist" }),
    ok([{ id: 2 }])
  );
  assert.deepEqual(res.data, [{ id: 2 }]);
  assert.equal(res.degraded, true);
});

test("kegagalan bukan-skema TIDAK memicu fallback dan errornya diteruskan", async () => {
  // Ini yang membedakan jaring pengaman dari penelan kesalahan: kalau RLS
  // menolak, pemanggil harus melihat penolakannya, bukan daftar kosong.
  let fallbackDipanggil = false;
  const rls = { code: "42501", message: "permission denied for table profiles" };
  const res = await queryWithFallback(
    "uji.rls",
    fail(rls),
    () => {
      fallbackDipanggil = true;
      return Promise.resolve({ data: [], error: null });
    }
  );
  assert.equal(fallbackDipanggil, false);
  assert.equal(res.error, rls);
  assert.equal(res.degraded, false);
});

test("sekali terbukti hilang, versi lengkapnya tidak dicoba lagi", async () => {
  const KEY = "uji.cache";
  let percobaanLengkap = 0;

  const primary = () => {
    percobaanLengkap += 1;
    return Promise.resolve({ data: null, error: { code: "42703", message: "column a.b does not exist" } });
  };

  await queryWithFallback(KEY, primary, ok([]));
  await queryWithFallback(KEY, primary, ok([]));
  await queryWithFallback(KEY, primary, ok([]));

  assert.equal(percobaanLengkap, 1, "hanya percobaan pertama yang boleh menyentuh jaringan");
  assert.equal(isDegraded(KEY), true);
});

test("count diteruskan untuk query berhitung", async () => {
  const res = await queryWithFallback(
    "uji.count",
    () => Promise.resolve({ data: [{ id: 1 }], count: 42, error: null }),
    ok([])
  );
  assert.equal(res.count, 42);
});

// ── formatChatTime ───────────────────────────────────────────────────────────
// Sebelumnya `toLocaleString()` tanpa argumen: format mengikuti locale
// perangkat, jadi hasilnya berbeda-beda per pengguna dan tidak pernah cocok
// dengan format tanggal di layar lain.

const NOW = new Date("2026-08-14T12:00:00");

test("pesan hari ini hanya menampilkan jam, tanpa detik", () => {
  const s = formatChatTime("2026-08-14T09:05:00", NOW);
  assert.match(s, /^\d{2}[.:]\d{2}$/, `dapat "${s}"`);
});

test("pesan tahun ini menampilkan tanggal dan bulan, tanpa tahun", () => {
  const s = formatChatTime("2026-08-10T03:53:48", NOW);
  assert.match(s, /10/);
  assert.ok(!s.includes("2026"), `tahun tidak perlu di tahun berjalan: "${s}"`);
});

test("pesan tahun lalu menyertakan tahunnya", () => {
  const s = formatChatTime("2025-12-31T23:00:00", NOW);
  assert.match(s, /2025/, `dapat "${s}"`);
});

test("waktu kosong atau tidak valid tidak menghasilkan Invalid Date", () => {
  for (const v of [null, undefined, "", "bukan tanggal"]) {
    assert.equal(formatChatTime(v, NOW), "");
  }
});
