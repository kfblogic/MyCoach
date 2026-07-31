// supabase/functions/send-health-assessment/index.ts
// Kirim hasil Health Assessment ke email customer.
//
// HTML laporannya dibangun di client (lib/health/healthReportHtml.ts) supaya
// isi PDF di aplikasi dan isi email tidak pernah berbeda. Fungsi ini cuma
// mengantar: verifikasi siapa yang memanggil, lalu serahkan ke provider email.
//
// Provider: Resend (https://resend.com) — dipilih karena cukup satu API key,
// tanpa SDK, tanpa domain verification untuk pengiriman uji ke alamat sendiri.
// Secret yang harus di-set: RESEND_API_KEY, opsional HEALTH_REPORT_FROM.

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const FROM = Deno.env.get("HEALTH_REPORT_FROM") ?? "MyCoach Indonesia <onboarding@resend.dev>";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader) return json({ error: "missing authorization" }, 401);

  // Pakai token pemanggil, bukan service role: penerimanya selalu email akun
  // yang memanggil, jadi tidak ada cara mengirim laporan ke alamat orang lain.
  const supabase = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });

  const { data: userRes, error: userErr } = await supabase.auth.getUser();
  const user = userRes?.user;
  if (userErr || !user?.email) return json({ error: "unauthorized" }, 401);

  let html = "";
  try {
    ({ html } = await req.json());
  } catch {
    return json({ error: "invalid body" }, 400);
  }
  if (!html || typeof html !== "string") return json({ error: "html required" }, 400);

  if (!RESEND_API_KEY) {
    return json({ error: "Layanan email belum dikonfigurasi (RESEND_API_KEY belum di-set)." }, 503);
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM,
      to: [user.email],
      subject: "Hasil Health Assessment — MyCoach Indonesia",
      html,
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    return json({ error: "provider rejected", detail }, 502);
  }

  return json({ ok: true, to: user.email });
});
