// supabase/functions/book_with_points_or_package/index.ts
// deno-lint-ignore-file no-explicit-any
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

function jsonResponse(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "").trim();

    if (!token) {
      return jsonResponse({ error: "Missing access token" }, 401);
    }

    // Verify user from JWT
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false,
        detectSessionInUrl: false,
      },
    });

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser(token);

    if (userErr || !user) {
      console.log("book_with_points_or_package: invalid user", userErr);
      return jsonResponse({ error: "Invalid user" }, 401);
    }

    const { booking_id, mode } = await req.json();

    if (!booking_id || (mode !== "package" && mode !== "loyalty")) {
      return jsonResponse(
        { error: "booking_id and valid mode (package|loyalty) are required" },
        400
      );
    }

    const { data, error } = await supabaseAdmin.rpc(
      "pay_booking_with_points_or_package",
      {
        p_customer_id: user.id,
        p_booking_id: booking_id,
        p_mode: mode,
      }
    );

    if (error) {
      console.log("RPC error pay_booking_with_points_or_package", error);
      return jsonResponse({ error: error.message }, 400);
    }

    return jsonResponse({ ok: true, result: data });
  } catch (e) {
    console.log("book_with_points_or_package error", e);
    return jsonResponse({ error: "Internal error" }, 500);
  }
});
