// lib/verify/verifyValidation.ts
// Diekstrak dari VerifyDataBase.tsx supaya bisa dipakai ulang oleh wizard trainer baru
// (app/trainer/profile/verify/data/*) tanpa duplikasi logic. Perilaku identik dengan sebelumnya.
import type { VerifyDraft as DraftShape } from "@lib/verify/verify-store";

export type Draft = DraftShape;

export type VerifyErrors = {
  nik?: string;
  name?: string;
  age?: string;
  birthDate?: string;
  address?: string;
  placeOfBirth?: string;
  gender?: string;
  rt?: string;
  rw?: string;
  village?: string;
  city?: string;
  province?: string;
  postalCode?: string;
};

export function calcAge(birthDate: string): string {
  const d = new Date(birthDate);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return String(Math.max(age, 0));
}

export function pad2(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}
export function toYMD(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
// Tampilan form pakai DD-MM-YYYY, penyimpanan (DB + calcAge) tetap YYYY-MM-DD
// (ISO, tidak ambigu) — ini murni formatter buat display, bukan format simpan.
export function toDMY(isoDate: string) {
  const [y, m, d] = isoDate.split("-");
  if (!y || !m || !d) return isoDate;
  return `${d}-${m}-${y}`;
}
export function sanitizeNik(value: string) {
  const digitsOnly = value.replace(/\D/g, "");
  return digitsOnly.slice(0, 16);
}

export function validateField(
  field: keyof Draft,
  value: string,
  all: Draft,
  purpose: "customer" | "trainer" = "customer"
) {
  switch (field) {
    case "nik":
      if (!value) return "NIK wajib diisi.";
      if (!/^\d{16}$/.test(value)) return "NIK harus 16 digit angka.";
      return;
    case "name":
      if (!value.trim()) return "Nama lengkap wajib diisi.";
      return;
    case "birthDate":
      if (!value.trim()) return "Tanggal lahir wajib diisi.";
      return;
    case "address":
      if (!value.trim()) return "Alamat wajib diisi.";
      return;
    case "placeOfBirth":
      if (purpose === "trainer" && !value.trim()) return "Tempat lahir wajib diisi.";
      return;
    case "gender":
      if (purpose === "trainer" && !value.trim()) return "Jenis kelamin wajib dipilih.";
      return;
    case "village":
      if (purpose === "trainer" && !value.trim()) return "Kelurahan/Desa wajib diisi.";
      return;
    case "city":
      if (purpose === "trainer" && !value.trim()) return "Kota/Kabupaten wajib diisi.";
      return;
    case "province":
      if (purpose === "trainer" && !value.trim()) return "Provinsi wajib diisi.";
      return;
    case "postalCode":
      if (purpose === "trainer" && !value.trim()) return "Kode pos wajib diisi.";
      return;
    default:
      return;
  }
}

export function validateAll(draft: Draft, purpose: "customer" | "trainer" = "customer"): VerifyErrors {
  const base: VerifyErrors = {
    nik: validateField("nik", draft.nik, draft, purpose),
    name: validateField("name", draft.name, draft, purpose),
    birthDate: validateField("birthDate", draft.birthDate, draft, purpose),
    address: validateField("address", draft.address, draft, purpose),
  };
  if (purpose === "trainer") {
    base.placeOfBirth = validateField("placeOfBirth", draft.placeOfBirth, draft, purpose);
    base.gender = validateField("gender", draft.gender, draft, purpose);
    base.village = validateField("village", draft.village, draft, purpose);
    base.city = validateField("city", draft.city, draft, purpose);
    base.province = validateField("province", draft.province, draft, purpose);
    base.postalCode = validateField("postalCode", draft.postalCode, draft, purpose);
  }
  return base;
}
