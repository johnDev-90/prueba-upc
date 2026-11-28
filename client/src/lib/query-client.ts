import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/http";

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // No se reintentan los 4xx (401, 403, 404...): repetirlos no cambia nada.
        retry: (count, error) =>
          !(error instanceof ApiError && error.status >= 400 && error.status < 500) &&
          count < 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}
