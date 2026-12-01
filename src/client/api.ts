import type { ErrorResponse } from '../shared/api';

export const call = async <T>(path: string, body?: unknown): Promise<T> => {
  const res = await fetch(`/api/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? null : JSON.stringify(body),
  });
  const data = (await res.json()) as T | ErrorResponse;
  if (!res.ok)
    throw new Error((data as ErrorResponse).error ?? `HTTP ${res.status}`);
  return data as T;
};
