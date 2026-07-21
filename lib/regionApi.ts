// lib/regionApi.ts
// Shared fetchers for Indonesia region hierarchy (provinsi/kota/kecamatan/desa) +
// kode pos auto-detect. Extracted from components/address-hierarchy-picker so both
// the existing (light/dark) picker and the auth-wizard dark-only picker share one
// data source/cache instead of duplicating fetch logic.
import { logErrorToServer } from "@lib/errorLogger";

export type RegionItem = { id: string; name: string };

export type AddressParts = {
  country: string;
  provinceId: string;
  provinceName: string;
  cityId: string;
  cityName: string;
  districtId: string;
  districtName: string;
  villageId: string;
  villageName: string;
  postalCode: string;
  addressDetail: string;
  formattedAddress: string;
};

export const DEFAULT_ADDRESS_PARTS: AddressParts = {
  country: "Indonesia",
  provinceId: "",
  provinceName: "",
  cityId: "",
  cityName: "",
  districtId: "",
  districtName: "",
  villageId: "",
  villageName: "",
  postalCode: "",
  addressDetail: "",
  formattedAddress: "",
};

export function composeAddress(parts: AddressParts) {
  return [
    parts.addressDetail,
    parts.villageName,
    parts.districtName,
    parts.cityName,
    parts.provinceName,
    parts.country ?? "Indonesia",
    parts.postalCode ? `Kode Pos ${parts.postalCode}` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

// api-regional-indonesia.vercel.app mati — pindah ke wilayah.id, API yang sama
// dipakai & terbukti jalan di components/forms/AddressForm.tsx.
const DEFAULT_BASE = "https://wilayah.id/api";

const provinceCache: Record<string, RegionItem[]> = {};
const cityCache: Record<string, RegionItem[]> = {};
const districtCache: Record<string, RegionItem[]> = {};
const villageCache: Record<string, RegionItem[]> = {};

async function fetchJson(url: string) {
  const res = await fetch(url);
  return res.json();
}

function sortByName(items: RegionItem[]) {
  return [...items].sort((a, b) => a.name.localeCompare(b.name));
}

function toRegionItems(json: any): RegionItem[] {
  return Array.isArray(json?.data)
    ? json.data.map((x: any) => ({ id: String(x.code), name: String(x.name) }))
    : [];
}

export async function fetchProvinces(base = DEFAULT_BASE): Promise<RegionItem[]> {
  if (provinceCache.all) return provinceCache.all;
  try {
    const json = await fetchJson(`${base}/provinces.json`);
    const sorted = sortByName(toRegionItems(json));
    provinceCache.all = sorted;
    return sorted;
  } catch (e) {
    await logErrorToServer({ error: e, tag: "regionApi:fetchProvinces" });
    return [];
  }
}

export async function fetchCities(provinceId: string, base = DEFAULT_BASE): Promise<RegionItem[]> {
  if (cityCache[provinceId]) return cityCache[provinceId];
  try {
    const json = await fetchJson(`${base}/regencies/${provinceId}.json`);
    const sorted = sortByName(toRegionItems(json));
    cityCache[provinceId] = sorted;
    return sorted;
  } catch (e) {
    await logErrorToServer({ error: e, tag: "regionApi:fetchCities" });
    return [];
  }
}

export async function fetchDistricts(cityId: string, base = DEFAULT_BASE): Promise<RegionItem[]> {
  if (districtCache[cityId]) return districtCache[cityId];
  try {
    const json = await fetchJson(`${base}/districts/${cityId}.json`);
    const sorted = sortByName(toRegionItems(json));
    districtCache[cityId] = sorted;
    return sorted;
  } catch (e) {
    await logErrorToServer({ error: e, tag: "regionApi:fetchDistricts" });
    return [];
  }
}

export async function fetchVillages(districtId: string, base = DEFAULT_BASE): Promise<RegionItem[]> {
  if (villageCache[districtId]) return villageCache[districtId];
  try {
    const json = await fetchJson(`${base}/villages/${districtId}.json`);
    const sorted = sortByName(toRegionItems(json));
    villageCache[districtId] = sorted;
    return sorted;
  } catch (e) {
    await logErrorToServer({ error: e, tag: "regionApi:fetchVillages" });
    return [];
  }
}

export async function resolvePostalCode(
  villageName: string,
  districtName: string
): Promise<{ code: string; auto: boolean }> {
  try {
    const res = await fetch(`https://kodepos.vercel.app/search?q=${encodeURIComponent(villageName.trim())}`);
    const json = await res.json();

    if (json.statusCode === 200 && Array.isArray(json.data) && json.data.length > 0) {
      const targetDistrict = districtName.toLowerCase().replace(/kecamatan\s+/i, "").trim();
      let bestMatch = json.data[0];
      for (const item of json.data) {
        if (item.district && item.district.toLowerCase().includes(targetDistrict)) {
          bestMatch = item;
          break;
        }
      }
      return { code: String(bestMatch.code), auto: true };
    }
    return { code: "", auto: false };
  } catch (e) {
    await logErrorToServer({ error: e, tag: "regionApi:resolvePostalCode" });
    return { code: "", auto: false };
  }
}
