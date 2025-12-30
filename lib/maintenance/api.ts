// lib/maintenance/api.ts
export type MaintenancePayload = {
  maintenance: boolean;
  allow_close: boolean;

  title?: string;
  subtitle?: string;
  message?: string;
  etaText?: string;
  reasonItems?: string[];

  updatedAt?: string;
};

const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

function withTimeout<T>(p: Promise<T>, ms = 6000): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("Maintenance API timeout")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}

export async function fetchMaintenanceStatus(): Promise<MaintenancePayload> {
  if (!BASE_URL) throw new Error("EXPO_PUBLIC_API_BASE_URL belum di-set");

  const res = await withTimeout(fetch(`${BASE_URL.replace(/\/$/, "")}/app-status`, {
    method: "GET",
    headers: { "Accept": "application/json" },
  }), 8000);

  if (!res.ok) {
    throw new Error(`Maintenance API HTTP ${res.status}`);
  }

  const json = await res.json();

  return {
    maintenance: !!json.maintenance,
    allow_close: json.allow_close !== false,

    title: json.title,
    subtitle: json.subtitle,
    message: json.message,
    etaText: json.etaText,
    reasonItems: Array.isArray(json.reasonItems) ? json.reasonItems : [],
    updatedAt: json.updatedAt,
  };
}
