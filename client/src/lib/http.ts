import { API_URL } from "@/lib/config";
import { sessionStore } from "@/lib/session-storage";
import type { ApiErrorBody, FieldError } from "@/types/api-error";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors: FieldError[] = [],
  ) {
    super(message);
  }
}

// El SessionProvider registra aquí qué hacer ante un 401 (logout + limpiar caché).
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

/** Cliente HTTP único: agrega el Bearer token y unifica el manejo de errores. */
export async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = sessionStore.get()?.accessToken;
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "No se pudo conectar con el servidor");
  }

  if (response.status === 204) return undefined as T;
  const body = (await response.json().catch(() => null)) as unknown;

  if (!response.ok) {
    const error = body as Partial<ApiErrorBody> | null;
    // 401 en una petición autenticada = sesión vencida o inválida.
    if (response.status === 401 && token) onUnauthorized?.();
    throw new ApiError(
      response.status,
      error?.message ?? "Ocurrió un error inesperado",
      error?.errors ?? [],
    );
  }
  return body as T;
}
