import { getToken } from './session.js';

export const FRIENDLY_MESSAGE = 'Não foi possível concluir a operação. Tente novamente.';

export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function api(method, path, body) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  let data = null;
  try {
    response = await fetch(`/api${path}`, { method, headers, body: body && JSON.stringify(body) });
    if (response.status !== 204) data = await response.json();
  } catch {
    throw new ApiError(response?.status ?? 0, FRIENDLY_MESSAGE);
  }
  if (response.ok) return data;
  const message = response.status >= 500 ? FRIENDLY_MESSAGE : (data?.error?.message ?? FRIENDLY_MESSAGE);
  throw new ApiError(response.status, message, data?.error?.details);
}
