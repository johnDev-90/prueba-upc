import type { ReactNode } from "react";
import { useSession } from "@/lib/session";

/**
 * Renderiza children solo para admin (el manager no ve crear, editar ni eliminar).
 * Es solo UI: la API responde 403 aunque alguien fuerce la petición.
 */
export function AdminOnly({
  children,
  fallback = null,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { isAdmin } = useSession();
  return <>{isAdmin ? children : fallback}</>;
}
