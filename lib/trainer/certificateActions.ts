import { supabase } from "@lib/supabase";

/* Dipakai app/trainer/certificate (edit pasca-onboarding) & wizard signup trainer. */

export type CertItem = {
  title: string;
  url: string; // storage path: trainer/<uid>/...
  type: "pdf" | "image";
  category?: string;
};

export const CERT_BUCKET = "certificate";

export function guessMime(name: string, fallback = "application/octet-stream") {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (["jpg", "jpeg"].includes(ext)) return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "pdf") return "application/pdf";
  return fallback;
}

export function mimeToType(mime: string): "pdf" | "image" {
  if (mime === "application/pdf") return "pdf";
  return "image";
}

export function fallbackTitle(name: string, provided?: string) {
  if (provided && provided.trim()) return provided.trim();
  const base = name.replace(/\.[^.]+$/, "");
  return base.replace(/[_\-]+/g, " ").trim() || "Certificate";
}

export async function loadTrainerCertificates(uid: string) {
  const { data, error } = await supabase
    .from("trainer")
    .select("certificates, certificates_draft")
    .eq("id", uid)
    .maybeSingle();
  if (error) throw error;
  return {
    saved: (data?.certificates ?? []) as CertItem[],
    draft: (data?.certificates_draft ?? []) as any[],
  };
}

export async function saveCertificates(uid: string, items: CertItem[]) {
  const { error } = await supabase.from("trainer").upsert({ id: uid, certificates: items }, { onConflict: "id" });
  if (error) throw error;
}

export async function uploadLocalToBucket(
  uid: string,
  fileUri: string,
  filename: string,
  mime: string,
  title?: string
): Promise<CertItem> {
  const resp = await fetch(fileUri);
  const buf = await resp.arrayBuffer();
  const safeName = filename.replace(/[^\w.\-]+/g, "_");
  const objectPath = `trainer/${uid}/${Date.now()}_${safeName}`;

  const { error } = await supabase.storage.from(CERT_BUCKET).upload(objectPath, buf, { upsert: false, contentType: mime });
  if (error) throw error;

  return { title: fallbackTitle(filename, title), url: objectPath, type: mimeToType(mime) };
}
