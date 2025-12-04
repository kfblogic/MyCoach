// lib/errorLogger.ts
import * as Device from "expo-device";
import { supabase } from "@lib/supabase";

type ErrorEntry = {
  at: string;        // timestamp ISO
  tag?: string;      // nama fitur / lokasi error
  message: string;   // pesan error
  stack?: string;    // stack trace kalau ada
  extra?: any;       // data tambahan (payload, params, dll)
};

type LogErrorParams = {
  error: unknown;
  tag?: string;
  extra?: any;
};

export async function logErrorToServer(params: LogErrorParams) {
  try {
    const { error, tag, extra } = params;

    // 1) ambil user_id (boleh null kalau belum login)
    const { data: auth } = await supabase.auth.getUser();
    const userId: string | null = auth?.user?.id ?? null;

    // 2) info device (singkat saja)
    const deviceInfo = `${Device.manufacturer ?? ""} ${Device.modelName ?? ""} (${Device.osName} ${Device.osVersion})`.trim();

    // 3) normalisasi error -> message & stack
    let message = "Unknown error";
    let stack: string | undefined;

    if (error instanceof Error) {
      message = error.message || "Error without message";
      stack = error.stack;
    } else if (typeof error === "string") {
      message = error;
    } else {
      try {
        message = JSON.stringify(error);
      } catch {
        message = String(error);
      }
    }

    const newEntry: ErrorEntry = {
      at: new Date().toISOString(),
      tag,
      message,
      stack,
      extra,
    };

    // 4) ambil row existing untuk user + device
    let query = supabase
      .from("error_log")
      .select("id, errors")
      .eq("device", deviceInfo);

    if (userId) {
      // user login → filter uuid biasa
      query = query.eq("user_id", userId);
    } else {
      // user belum login → cari row dengan user_id IS NULL
      query = query.is("user_id", null);
    }

    const { data: existing, error: fetchErr } = await query;

    if (fetchErr) {
      if (__DEV__) {
        console.error("Failed to fetch error-log:", fetchErr);
      }
      return;
    }

    let errorsArray: ErrorEntry[] = [];

    const firstRow = Array.isArray(existing) && existing.length > 0 ? existing[0] : null;

    if (firstRow?.errors && Array.isArray(firstRow.errors)) {
      errorsArray = firstRow.errors as ErrorEntry[];
    }


    errorsArray.push(newEntry);

    // Batasi panjang array (misal hanya simpan 100 error terakhir)
    if (errorsArray.length > 100) {
      errorsArray = errorsArray.slice(errorsArray.length - 100);
    }

    // 5) upsert row
    const payload = {
      user_id: userId,          // boleh null
      device: deviceInfo,
      errors: errorsArray,
      updated_at: new Date().toISOString(),
    };
    console.log(userId);

    const { error: upsertErr } = await supabase
      .from("error_log")
      .upsert(payload, {
        onConflict: "user_id,device",
      });

    if (upsertErr && __DEV__) {
      if (upsertErr.code === "42501") {
        // RLS block → anggap saja tidak bisa log, tapi jangan bikin crash loop
        console.warn("RLS blocked error_log upsert:", upsertErr.message);
      } else {
        console.error("Failed to upsert error-log:", upsertErr);
      }
    }
  } catch (fatal) {
    if (__DEV__) {
      console.error("logErrorToServer fatal:", fatal);
    }
  }
}

