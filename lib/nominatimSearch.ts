// lib/nominatimSearch.ts
// Pencarian alamat via Nominatim (OpenStreetMap — gratis, tanpa API key, tanpa
// batas request wajar). Query informal ala "kost griya putra depok" sering
// gagal exact-match (POI kecil jarang terindeks OSM, dan parser Nominatim bisa
// nyerah total kalau satu kata di ujung dianggap tidak cocok apa pun). Fallback
// bertahap di sini: coba frasa penuh dulu, kalau kosong buang kata TERAKHIR
// (biasanya nama kota/area yang terlalu menyempitkan pencarian nama tempat) lalu
// coba lagi, diulang sampai dapat hasil atau tersisa 1 kata.
export async function fetchNominatimResults(rawQuery: string, opts?: { limit?: number }): Promise<any[]> {
  const limit = opts?.limit ?? 15;
  const words = rawQuery.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];

  for (let dropCount = 0; dropCount < words.length; dropCount++) {
    const attempt = words.slice(0, words.length - dropCount).join(" ");
    const url =
      "https://nominatim.openstreetmap.org/search" +
      `?q=${encodeURIComponent(attempt)}&format=jsonv2&countrycodes=id&addressdetails=1&limit=${limit}`;
    try {
      const res = await fetch(url, { headers: { "User-Agent": "MyCoachApp/1.0" } });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json) && json.length) return json;
      }
    } catch {
      // coba varian query berikutnya (lebih pendek)
    }
  }
  return [];
}
