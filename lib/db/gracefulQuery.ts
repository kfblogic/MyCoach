// lib/db/gracefulQuery.ts
//
// Aplikasi dan panel admin berbagi satu database, tapi tidak dirilis bersamaan.
// Selama jendela itu, aplikasi yang sudah tahu tentang sebuah kolom bisa berjalan
// di atas database yang belum punya kolomnya.
//
// PostgREST tidak memaafkan hal ini: satu kolom tak dikenal di dalam `select`
// membuat SELURUH permintaan ditolak, bukan hanya kolom itu. Akibatnya bukan
// "ikon tidak muncul" melainkan "daftar kategorinya kosong" — persis yang sempat
// terjadi ke customer.
//
// Helper ini menjalankan query yang diinginkan, dan hanya kalau penolakannya
// benar-benar soal skema, mengulangnya dengan versi tanpa kolom tersebut.
// Sengaja tanpa impor apa pun. Modul ini murni logika, jadi bisa diuji langsung
// oleh Node tanpa menyeret klien Supabase atau lingkungan React Native.
interface QueryResult<T> {
  data: T | null;
  error: { code?: string; message?: string } | null;
  /** Terisi hanya kalau query memakai `{ count: "exact" }`. */
  count?: number | null;
}

/** Sekali sebuah key terbukti tidak didukung, versi lengkapnya tidak dicoba lagi. */
const degraded = new Set<string>();

/** True hanya untuk penolakan karena kolom/tabel belum ada — bukan RLS, bukan jaringan. */
export function isMissingSchemaError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  // 42703 = undefined_column, PGRST204/205 = kolom/tabel tidak ada di skema cache.
  if (error.code === "42703" || error.code === "PGRST204" || error.code === "PGRST205") return true;
  return /does not exist|could not find the (table|column)/i.test(error.message ?? "");
}

/**
 * Jalankan `primary`; kalau ditolak karena skema, jalankan `fallback`.
 *
 * `key` cuma penanda cache — pakai sesuatu yang stabil seperti
 * "service_categories.icons".
 */
export async function queryWithFallback<T>(
  key: string,
  primary: () => PromiseLike<QueryResult<T>>,
  fallback: () => PromiseLike<QueryResult<T>>
): Promise<QueryResult<T> & { degraded: boolean }> {
  if (degraded.has(key)) {
    const res = await fallback();
    return { ...res, degraded: true };
  }

  const res = await primary();
  if (!isMissingSchemaError(res.error)) return { ...res, degraded: false };

  degraded.add(key);
  // Tidak dikirim ke error_log: kondisinya sudah diketahui dan disengaja
  // (skema menyusul kode), dan setiap layar yang terkena akan mengulanginya
  // ratusan kali. `scripts/schema-parity.mjs` yang melaporkannya secara utuh.
  console.warn(`[db] ${key}: kolom belum ada di database — query dijalankan tanpa kolom itu.`);

  const alt = await fallback();
  return { ...alt, degraded: true };
}

/** True bila `key` sudah terbukti tidak didukung database ini. */
export const isDegraded = (key: string) => degraded.has(key);
