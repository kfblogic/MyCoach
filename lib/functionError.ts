// lib/functionError.ts
// supabase.functions.invoke() melempar FunctionsHttpError dengan pesan generik
// "Edge Function returned a non-2xx status code"; isi error asli dari server ada di
// `error.context` (Response). Helper ini mengambilnya supaya user melihat pesan yang jelas
// (mis. "Layanan email belum dikonfigurasi.") alih-alih pesan teknis.
export async function functionErrorMessage(error: any, fallback: string): Promise<string> {
  try {
    const ctx = error?.context;
    if (ctx && typeof ctx.json === "function") {
      const body = await ctx.clone().json();
      const msg = body?.error ?? body?.message;
      if (typeof msg === "string" && msg.trim()) return msg;
    }
  } catch {
    // body bukan JSON — pakai fallback
  }
  const m = String(error?.message ?? "");
  return m && !/non-2xx/i.test(m) ? m : fallback;
}
