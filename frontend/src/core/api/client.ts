export const API_V1_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "/api/v1";

export const API_ROOT_BASE =
  API_V1_BASE === "/api/v1" ? "" : API_V1_BASE.replace(/\/api\/v1$/, "");

const TOKEN_STORAGE_KEY = "electrostock_access_token";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

function extractErrorDetail(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const detail = (body as { detail?: unknown }).detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "msg" in item) {
          const loc = Array.isArray((item as { loc?: unknown }).loc)
            ? (item as { loc: unknown[] }).loc.slice(-1)[0]
            : "";
          return loc ? `${String(loc)}: ${String((item as { msg: unknown }).msg)}` : String((item as { msg: unknown }).msg);
        }
        return JSON.stringify(item);
      })
      .join(" · ");
  }
  return fallback;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { useRootBase?: boolean } = {}
): Promise<T> {
  const { useRootBase = false, headers: customHeaders, ...rest } = options;
  const base = useRootBase ? API_ROOT_BASE : API_V1_BASE;
  const url = `${base}${path}`;

  const token = getStoredToken();
  const headers = new Headers(customHeaders);
  if (!headers.has("Content-Type") && rest.body && !(rest.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(url, { ...rest, headers, cache: "no-store" });
  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get("content-type") || "";
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (contentType.includes("application/json")) {
      const json = await res.json().catch(() => null);
      message = extractErrorDetail(json, message);
    } else {
      const text = await res.text().catch(() => "");
      if (text) message = text;
    }
    throw new ApiError(message, res.status);
  }

  if (contentType.includes("application/json")) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}
