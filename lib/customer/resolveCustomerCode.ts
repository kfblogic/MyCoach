// lib/customer/resolveCustomerCode.ts
// Kode customer (4 digit, dipakai mengundang anggota booking) -> id. Tabel `customer` tidak lagi
// bisa dibaca lintas-user (memuat alamat/poin), jadi pencarian lewat RPC `resolve_customer_code`
// yang hanya mengembalikan id. Bentuk hasil meniru `.maybeSingle()` supaya pemanggil lama tetap sama.
import { supabase } from "@lib/supabase";

export async function resolveCustomerCode(
  code: string
): Promise<{ data: { id: string; customer_id: string } | null; error: any }> {
  const { data, error } = await supabase.rpc("resolve_customer_code", { p_code: String(code) });
  if (error) return { data: null, error };
  return { data: data ? { id: String(data), customer_id: String(code) } : null, error: null };
}
