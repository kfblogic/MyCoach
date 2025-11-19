// lib/auth/parseSupabaseAuthUrl.ts

export type ParsedAuth = {
  access_token?: string;
  refresh_token?: string;
  code?: string | null;
  error?: string | null;
  error_description?: string | null;
};

/**
 * Ambil fragment (#...) dari URL dan balikin sebagai URLSearchParams.
 * Aman untuk dipanggil dengan null/undefined.
 */
export function getHashParams(url?: string | null): URLSearchParams {
  if (!url) return new URLSearchParams();
  const hashIndex = url.indexOf("#");
  if (hashIndex < 0) return new URLSearchParams();
  const raw = url.slice(hashIndex + 1);
  return new URLSearchParams(raw);
}

/**
 * Ambil query (?...) dari URL dan balikin sebagai URLSearchParams.
 * Aman untuk dipanggil dengan null/undefined.
 */
export function getQueryParams(url?: string | null): URLSearchParams {
  if (!url) return new URLSearchParams();
  const queryIndex = url.indexOf("?");
  if (queryIndex < 0) return new URLSearchParams();
  const hashIndex = url.indexOf("#");
  const raw =
    hashIndex >= 0
      ? url.slice(queryIndex + 1, hashIndex)
      : url.slice(queryIndex + 1);

  return new URLSearchParams(raw);
}

/**
 * Parser generik untuk callback Supabase (OAuth/email link).
 * Bisa dipakai di:
 *  - hasil WebBrowser.openAuthSessionAsync().url
 *  - Linking.useURL()
 *  - window.location.href (web)
 */
export function parseSupabaseAuthUrl(url: string | null): ParsedAuth {
  if (!url) return {};

  const hashParams = getHashParams(url);
  const queryParams = getQueryParams(url);

  const error =
    hashParams.get("error") || queryParams.get("error");
  const error_description =
    hashParams.get("error_description") ||
    queryParams.get("error_description");

  const access_token =
    hashParams.get("access_token") ||
    queryParams.get("access_token") ||
    undefined;

  const refresh_token =
    hashParams.get("refresh_token") ||
    queryParams.get("refresh_token") ||
    undefined;

  const code = queryParams.get("code");

  return { access_token, refresh_token, code, error, error_description };
}
