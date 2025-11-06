// supabase/functions/get_verification_asset/index.ts
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const AES_KEY_B64 = Deno.env.get("VERIF_AES_KEY")!;
const BUCKET = "verification";

function b64ToBytes(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}

Deno.serve(async (req) => {
  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return new Response("Unauthorized", { status: 401 });

    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    const user_id = url.searchParams.get("user_id");
    const kind = url.searchParams.get("kind");

    let query = supabase.from("verification_assets").select("id,user_id,kind,storage_path,mime,iv").limit(1);
    if (id) query = query.eq("id", id);
    else if (user_id && kind) query = query.eq("user_id", user_id).eq("kind", kind);
    else return new Response("Missing selector", { status: 400 });

    const { data: rows, error } = await query;
    if (error || !rows?.length) return new Response("Not found", { status: 404 });
    const row = rows[0];

    // Cek admin atau owner
    const { data: prof } = await supabase.from("profiles").select("is_admin").eq("id", user.id).maybeSingle();
    const isAdmin = !!prof?.is_admin;
    if (!(isAdmin || row.user_id === user.id)) return new Response("Forbidden", { status: 403 });

    // Download ciphertext
    const { data: obj, error: downErr } = await supabase.storage.from(BUCKET).download(row.storage_path);
    if (downErr) return new Response(downErr.message, { status: 500 });
    const ciphertext = new Uint8Array(await obj.arrayBuffer());

    // Decrypt
    const keyRaw = b64ToBytes(AES_KEY_B64);
    const cryptoKey = await crypto.subtle.importKey("raw", keyRaw, { name: "AES-GCM" }, false, ["decrypt"]);
    // `row.iv` dari bytea biasanya terdeser ke Uint8Array/ArrayBuffer oleh supabase-js:
    const iv = new Uint8Array(row.iv as unknown as ArrayBuffer);
    const plaintextBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, cryptoKey, ciphertext);
    const bytes = new Uint8Array(plaintextBuf);

    return new Response(bytes, {
      headers: {
        "Content-Type": row.mime,
        "Cache-Control": "private, max-age=60"
      }
    });
  } catch (e) {
    return new Response(String(e?.message || e), { status: 500 });
  }
});
