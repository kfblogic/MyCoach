// lib/verify/ktpOcr.ts
// OCR e-KTP on-device (ML Kit): (1) validasi foto yang diambil benar e-KTP atau
// bukan (cek label field khas KTP), (2) best-effort ekstrak field ke draft
// verifikasi.
//
// ponytail: KTP tata-letaknya 2 kolom (label kiri, value kanan). ML Kit KADANG
// balikin label & value sebagai line terpisah (row-matching via posisi Y), TAPI
// kadang malah menggabungkan keduanya jadi satu line ("TempatTglLahir BEKASI,
// 22-02-2003") tergantung kualitas foto/sudut. Dua strategi dicoba per baris:
// (1) label = line paling kiri, value = sisa line di baris yang sama; (2) kalau
// itu kosong, coba regex inline atas gabungan teks baris. Tetap heuristik, bukan
// parser sempurna — user selalu bisa koreksi manual di form setelah pre-fill.
import TextRecognition from "@react-native-ml-kit/text-recognition";
import type { VerifyDraft } from "./verify-store";

const KTP_KEYWORDS = [
  "NIK", "PROVINSI", "KABUPATEN", "KOTA", "NAMA", "JENIS KELAMIN",
  "KEWARGANEGARAAN", "AGAMA", "ALAMAT", "BERLAKU HINGGA",
];
const MIN_KEYWORD_MATCHES = 3;

export type KtpOcrResult = {
  isKtp: boolean;
  rawText: string;
  fields: Partial<VerifyDraft>;
};

type OcrLine = { text: string; top: number; left: number };

function normLabel(s: string): string {
  return s.toLowerCase().replace(/[^a-z]/g, "");
}

function groupIntoRows(lines: OcrLine[]): OcrLine[][] {
  const sorted = [...lines].sort((a, b) => a.top - b.top);
  if (!sorted.length) return [];

  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) gaps.push(sorted[i].top - sorted[i - 1].top);
  const avgGap = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 20;
  const tolerance = Math.max(10, avgGap * 0.5);

  const rows: OcrLine[][] = [];
  for (const line of sorted) {
    const current = rows[rows.length - 1];
    if (current && Math.abs(line.top - current[0].top) <= tolerance) {
      current.push(line);
    } else {
      rows.push([line]);
    }
  }
  return rows;
}

// Perbaikan huruf yang biasa ketuker angka khusus NIK (16 digit).
function digitsFromNik(raw: string): string {
  const fixed = raw.toUpperCase().replace(/[OQ]/g, "0").replace(/[IL]/g, "1").replace(/S/g, "5").replace(/B/g, "8");
  return fixed.replace(/\D/g, "").slice(0, 16);
}

function applyPlaceAndDate(value: string, fields: Partial<VerifyDraft>) {
  const parts = value.split(",");
  if (parts[0]) fields.placeOfBirth = parts[0].trim();
  const dateMatch = value.match(/(\d{2})[-\/](\d{2})[-\/](\d{4})/);
  if (dateMatch) fields.birthDate = `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`;
}

function applyRtRw(value: string, fields: Partial<VerifyDraft>) {
  const m = value.match(/(\d{1,3})\s*\/\s*(\d{1,3})/);
  if (m) { fields.rt = m[1]; fields.rw = m[2]; }
}

// Fallback saat label & value ML Kit gabung jadi satu line — regex longgar,
// nama field sudah pasti mengandung noise OCR jadi hanya cocokkan prefix label.
const INLINE_FALLBACKS: { test: (norm: string) => boolean; apply: (fullText: string, fields: Partial<VerifyDraft>) => void }[] = [
  {
    test: (l) => l.startsWith("nik"),
    apply: (t, f) => { const m = t.match(/(\d[\dOQILSB]{9,19})/i); if (m) f.nik = digitsFromNik(m[1]); },
  },
  {
    test: (l) => l.startsWith("nama") && !l.includes("kewarganegaraan"),
    apply: (t, f) => { const m = t.match(/nama\s*[:.]?\s*(.+)$/i); if (m) f.name = m[1].trim(); },
  },
  {
    test: (l) => l.includes("lahir"),
    apply: (t, f) => { const m = t.match(/lahir\s*[:.]?\s*(.+)$/i); if (m) applyPlaceAndDate(m[1], f); },
  },
  {
    test: (l) => l.includes("kelamin"),
    apply: (t, f) => {
      if (/PEREMPUAN/i.test(t)) f.gender = "Female";
      else if (/LAKI/i.test(t)) f.gender = "Male";
    },
  },
  {
    test: (l) => l.startsWith("alamat"),
    apply: (t, f) => { const m = t.match(/alamat\s*[:.]?\s*(.+)$/i); if (m) f.address = m[1].trim(); },
  },
  {
    test: (l) => l.includes("rtrw") || l.includes("rt") && l.includes("rw"),
    apply: applyRtRw,
  },
  {
    test: (l) => l.includes("desa") || l.includes("kelurahan"),
    apply: (t, f) => { const m = t.match(/(?:desa|kelurahan)\s*[:.\/]?\s*(.+)$/i); if (m) f.village = m[1].trim(); },
  },
];

export async function recognizeKtp(uri: string): Promise<KtpOcrResult> {
  const result = await TextRecognition.recognize(uri);
  const rawText = result.text || "";
  const upper = rawText.toUpperCase();

  const matchedKeywords = KTP_KEYWORDS.filter((k) => upper.includes(k));
  const isKtp = matchedKeywords.length >= MIN_KEYWORD_MATCHES;

  const ocrLines: OcrLine[] = result.blocks.flatMap((b) =>
    b.lines
      .filter((l) => l.frame)
      .map((l) => ({ text: l.text, top: l.frame!.top, left: l.frame!.left }))
  );
  const rows = groupIntoRows(ocrLines);
  const fields: Partial<VerifyDraft> = {};

  for (const row of rows) {
    const byLeft = [...row].sort((a, b) => a.left - b.left);
    const [labelLine, ...rest] = byLeft;
    const label = normLabel(labelLine.text);
    const value = rest.map((r) => r.text).join(" ").trim();
    const fullRowText = byLeft.map((r) => r.text).join(" ");

    if (value) {
      // Kolom label & value terpisah jadi line berbeda — kasus normal.
      if (label.includes("nik")) {
        const nik = digitsFromNik(value);
        if (nik.length >= 10) fields.nik = nik;
      } else if (label.includes("nama") && !label.includes("kewarganegaraan")) {
        fields.name = value;
      } else if (label.includes("lahir")) {
        applyPlaceAndDate(value, fields);
      } else if (label.includes("kelamin")) {
        if (/PEREMPUAN/i.test(value)) fields.gender = "Female";
        else if (/LAKI/i.test(value)) fields.gender = "Male";
      } else if (label.includes("alamat")) {
        fields.address = value;
      } else if (label.includes("rtrw")) {
        applyRtRw(value, fields);
      } else if (label.includes("desa") || label.includes("kelurahan")) {
        fields.village = value;
      }
      continue;
    }

    // Label & value ML Kit gabung jadi satu line — coba regex inline.
    const fallback = INLINE_FALLBACKS.find((f) => f.test(label));
    if (fallback) fallback.apply(fullRowText, fields);
  }

  // Baris header (bukan bagian kolom label:value) — nama provinsi/kota biasanya
  // baris tersendiri di atas, dicari dari teks gabungan seperti semula.
  const flatLines = rawText.split("\n").map((l) => l.trim()).filter(Boolean);
  const cityHeader = flatLines.find((l) => /^(KOTA|KABUPATEN)\s+/i.test(l));
  if (cityHeader) fields.city = cityHeader;
  const provinceHeader = flatLines.find((l) => /^PROVINSI\s+/i.test(l));
  if (provinceHeader) fields.province = provinceHeader.replace(/^PROVINSI\s+/i, "").trim();

  return { isKtp, rawText, fields };
}
