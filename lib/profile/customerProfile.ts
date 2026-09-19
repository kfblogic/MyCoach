// lib/profile/customerProfile.ts
// Profil customer yang dilihat trainer. Kolom non-sensitif dari view `profiles_public`;
// nomor HP hanya lewat RPC `get_customer_contact` (server memastikan trainer punya booking
// dengan customer tsb). `profiles` sendiri tidak lagi bisa dibaca lintas-user.
import { supabase } from "@lib/supabase";

export type CustomerProfileForTrainer = {
  id: string;
  full_name: string | null;
  gender: string | null;
  phone: string | null;
  bio: string | null;
  avatar_url: string | null;
  created_at: string | null;
};

export async function loadCustomerProfileForTrainer(
  customerId: string
): Promise<{ data: CustomerProfileForTrainer | null; error: any }> {
  const [pub, contact] = await Promise.all([
    supabase
      .from("profiles_public")
      .select("id, full_name, gender, bio, avatar_url, created_at")
      .eq("id", customerId)
      .maybeSingle(),
    supabase.rpc("get_customer_contact", { p_customer_id: customerId }),
  ]);

  if (pub.error) return { data: null, error: pub.error };
  if (!pub.data) return { data: null, error: null };

  // Kontak gagal/kosong (mis. belum ada booking) tidak boleh membuat seluruh profil gagal.
  const phone = Array.isArray(contact.data) ? (contact.data[0]?.phone ?? null) : null;
  return { data: { ...(pub.data as any), phone }, error: null };
}
