import { getSupabase } from "./supabase";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = "ApiError";
  }
}

async function authHeaders(): Promise<HeadersInit> {
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError("Not authenticated", 401);
  return { Authorization: `Bearer ${token}` };
}

export async function apiFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const auth = await authHeaders();
  const res = await fetch(path, {
    ...init,
    headers: { ...auth, ...(init.headers ?? {}) },
  });
  if (!res.ok && res.headers.get("content-type")?.includes("application/json")) {
    const body = (await res.clone().json().catch(() => ({}))) as {
      error?: string;
    };
    throw new ApiError(body.error ?? res.statusText, res.status);
  }
  return res;
}

export async function apiJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await apiFetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  return (await res.json()) as T;
}
