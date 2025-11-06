// supabase/functions/upload_verification_asset/index.ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabaseUrl = Deno.env.get("SUPABASE_URL");
const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
const AES_KEY_B64 = Deno.env.get("VERIF_AES_KEY"); // base64 32 bytes
const BUCKET = "verification";
function b64ToBytes(b64) {
  return Uint8Array.from(atob(b64), (c)=>c.charCodeAt(0));
}
function bytesToB64(bytes) {
  let s = "";
  for (const b of bytes)s += String.fromCharCode(b);
  return btoa(s);
}
Deno.serve(async (req)=>{
  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: {
          Authorization: req.headers.get("Authorization") ?? ""
        }
      }
    });
    const { data: { user }, error: userErr } = await supabase.auth.getUser();
    if (userErr || !user) {
      console.log("ERROR Unauthorized");
      return new Response("Unauthorized", {
        status: 401
      });
    }
    console.log(user);
    const { kind, mime, dataBase64 } = await req.json();
    console.log("Data : ", {
      kind,
      mime,
      dataBase64
    });
    if (![
      "ktp",
      "face"
    ].includes(kind)) {
      console.log("ERROR Invalid kind");
      return new Response("Invalid kind", {
        status: 400
      });
    }
    if (typeof mime !== "string" || !mime.startsWith("image/")) {
      console.log("ERROR Invalid mime");
      return new Response("Invalid mime", {
        status: 400
      });
    }
    if (!dataBase64) {
      console.log("ERROR Missing data");
      return new Response("Missing data", {
        status: 400
      });
    }
    const raw = b64ToBytes(String(dataBase64));
    if (raw.byteLength > 4 * 1024 * 1024) {
      console.log("ERROR Too Large");
      return new Response("Too large", {
        status: 413
      });
    }
    // Import AES key
    const keyRaw = b64ToBytes(AES_KEY_B64);
    if (keyRaw.byteLength !== 32) {
      console.log("ERROR Bad key size");
      return new Response("Bad key size", {
        status: 500
      });
    }
    const cryptoKey = await crypto.subtle.importKey("raw", keyRaw, {
      name: "AES-GCM"
    }, false, [
      "encrypt"
    ]);
    // Encrypt
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertextBuf = await crypto.subtle.encrypt({
      name: "AES-GCM",
      iv
    }, cryptoKey, raw);
    const ciphertext = new Uint8Array(ciphertextBuf);
    const path = `verif/${user.id}/${kind}.bin`;
    // Upload ciphertext ke Storage (octet-stream)
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, ciphertext, {
      upsert: true,
      contentType: "application/octet-stream",
      cacheControl: "3600"
    });
    if (upErr) {
      console.log("ERROR UppEr: ", upErr.message);
      return new Response(upErr.message, {
        status: 500
      });
    }
    const iv_b64 = bytesToB64(iv);

    return new Response(JSON.stringify({ objectPath: path, iv_b64 }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.log("ERROR Try Catch", e.message);
    return new Response(String(e?.message || e), {
      status: 500
    });
  }
});
