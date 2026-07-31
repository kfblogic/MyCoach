// lib/health/healthReportHtml.ts
// Satu sumber tampilan laporan Health Assessment: dipakai PDF di aplikasi
// (expo-print) DAN email ke customer. Ditaruh terpisah supaya kedua keluaran
// tidak pernah berbeda isi — kalau dipisah, salah satunya pasti basi.

export type ReportRow = { label: string; value: string; risk?: boolean };
export type ReportSection = { title: string; rows: ReportRow[] };

export type HealthReportInput = {
  customerName: string;
  assessedBy?: string | null;
  assessedAt?: string | null;   // ISO
  validUntil?: string | null;   // ISO
  sections: ReportSection[];
};

function esc(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmt(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/**
 * Laporan sengaja dibuat terang (bukan tema gelap aplikasi): ini dokumen yang
 * dicetak dan dibaca di email, di mana latar gelap boros tinta dan sering
 * dipaksa jadi putih oleh klien email.
 */
export function buildHealthReportHtml(input: HealthReportInput): string {
  const meta: [string, string][] = [
    ["Assessment for", input.customerName],
    ["Assessed by", input.assessedBy || "-"],
    ["Completed in", fmt(input.assessedAt)],
    ["Valid until", fmt(input.validUntil)],
  ];

  const metaHtml = meta
    .map(
      ([k, v]) =>
        `<tr><td class="k">${esc(k)}</td><td class="v">${esc(v)}</td></tr>`
    )
    .join("");

  const sectionsHtml = input.sections
    .filter((s) => s.rows.length > 0)
    .map((s) => {
      const rows = s.rows
        .map(
          (r) =>
            `<tr class="${r.risk ? "risk" : ""}">` +
            `<td class="k">${esc(r.label)}</td>` +
            `<td class="v">${esc(r.value || "-")}${r.risk ? ' <span class="flag">Perlu perhatian</span>' : ""}</td></tr>`
        )
        .join("");
      return `<h2>${esc(s.title)}</h2><table class="rows">${rows}</table>`;
    })
    .join("");

  return `<!doctype html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Health Assessment — ${esc(input.customerName)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Helvetica Neue", Arial, sans-serif; color: #1C1C1C;
         margin: 0; padding: 32px; background: #fff; }
  .brand { font-size: 13px; letter-spacing: 2px; color: #B8901F; font-weight: 700; }
  h1 { font-size: 24px; margin: 6px 0 2px; letter-spacing: .5px; }
  .sub { color: #666; font-size: 13px; margin-bottom: 22px; }
  table { width: 100%; border-collapse: collapse; }
  table.meta { margin-bottom: 26px; background: #FAF7EC; border-radius: 8px; overflow: hidden; }
  table.meta td { padding: 9px 14px; font-size: 13px; }
  h2 { font-size: 15px; margin: 24px 0 8px; padding-bottom: 6px;
       border-bottom: 2px solid #EFD36A; color: #1C1C1C; }
  table.rows td { padding: 8px 4px; font-size: 13px; border-bottom: 1px solid #EEE;
                  vertical-align: top; }
  td.k { color: #666; width: 44%; }
  td.v { color: #1C1C1C; font-weight: 600; }
  tr.risk td.v { color: #B3261E; }
  .flag { display: inline-block; margin-left: 6px; padding: 1px 6px; border-radius: 4px;
          background: #FDECEA; color: #B3261E; font-size: 11px; font-weight: 700; }
  .foot { margin-top: 30px; padding-top: 12px; border-top: 1px solid #EEE;
          color: #888; font-size: 11px; line-height: 1.6; }
</style></head>
<body>
  <div class="brand">MYCOACH INDONESIA</div>
  <h1>Health Assessment</h1>
  <div class="sub">Ringkasan penilaian kesehatan yang diisi oleh coach kamu.</div>
  <table class="meta">${metaHtml}</table>
  ${sectionsHtml || "<p>Belum ada data penilaian.</p>"}
  <div class="foot">
    Dokumen ini dibuat otomatis oleh MyCoach Indonesia dan bersifat rahasia — hanya untuk
    kamu dan coach yang menangani sesimu. Bukan diagnosis medis; konsultasikan ke tenaga
    kesehatan untuk keputusan medis apa pun.
  </div>
</body></html>`;
}
