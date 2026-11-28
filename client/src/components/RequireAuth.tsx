import { useRouter } from "next/router";
import { useEffect, type ReactNode } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { useSession } from "@/lib/session";

/** Muestra el contenido solo con sesión; sin sesión redirige a /login. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    // Nunca durante "loading": todavía no se leyó localStorage.
    if (status === "anonymous") void router.replace("/login");
  }, [status, router]);

  if (status !== "authenticated") return <Spinner label="Verificando sesión…" />;
  return <>{children}</>;
}
