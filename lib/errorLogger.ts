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

    // 1) ambil user_id (kalau belum login boleh null)
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id ?? null;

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
    const { data: existing, error: fetchErr } = await supabase
      .from("error_log")
      .select("id, errors")
      .eq("user_id", userId)
      .eq("device", deviceInfo)
      .maybeSingle();

    if (fetchErr) {
      // Jangan lempar error; cukup log ke console saat dev
      if (__DEV__) {
        console.error("Failed to fetch error-log:", fetchErr);
      }
      return;
    }

    let errorsArray: ErrorEntry[] = [];

    if (existing?.errors && Array.isArray(existing.errors)) {
      errorsArray = existing.errors as ErrorEntry[];
    }

    errorsArray.push(newEntry);

    // Batasi panjang array (misal hanya simpan 100 error terakhir)
    if (errorsArray.length > 100) {
      errorsArray = errorsArray.slice(errorsArray.length - 100);
    }

    // 5) upsert row
    const payload = {
      user_id: userId,
      device: deviceInfo,
      errors: errorsArray,
      updated_at: new Date().toISOString(),
    };

    const { error: upsertErr } = await supabase
      .from("error-log")
      .upsert(payload, {
        onConflict: "user_id,device",
      });

    if (upsertErr && __DEV__) {
      console.error("Failed to upsert error-log:", upsertErr);
    }
  } catch (fatal) {
    // Jangan sampai logger bikin app crash
    if (__DEV__) {
      console.error("logErrorToServer fatal:", fatal);
    }
  }
}
