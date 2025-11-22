import { supabase } from "@lib/supabase";

export async function getSignedUrl(path: string, bucket: string, expiresIn = 60 * 15): Promise<string> {
  const { data, error } = await supabase
    .storage
    .from(bucket)
    .createSignedUrl(path, expiresIn);
  if (error) throw error;
  return data.signedUrl;
}

export function getPublicUrl(path: string, bucket: string) {
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}