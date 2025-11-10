import { supabase } from "@lib/supabase";

const CERT_BUCKET = 'certificate'

export async function getSignedUrl(path: string, expiresIn = 60 * 15): Promise<string> {
  const { data, error } = await supabase
    .storage
    .from(CERT_BUCKET)
    .createSignedUrl(path, expiresIn);
  if (error) throw error;
  return data.signedUrl;
}
