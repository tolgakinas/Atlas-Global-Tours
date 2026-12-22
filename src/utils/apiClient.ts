import { getActiveBearerToken } from './adminSession';

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = await getActiveBearerToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    // Shared hosting can drop the Authorization header before PHP sees it.
    headers['X-Atlas-Auth'] = token;
  }
  return headers;
}

export async function apiFetchJson<T = Record<string, unknown>>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
  } = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const headers = await getAuthHeaders();
  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}
