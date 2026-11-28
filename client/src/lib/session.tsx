import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { http, setUnauthorizedHandler } from "@/lib/http";
import { sessionStore } from "@/lib/session-storage";
import type { LoginResponse, Session, User } from "@/types/user";

type Status = "loading" | "authenticated" | "anonymous";

interface SessionContextValue {
  status: Status;
  user: User | null;
  isAdmin: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  // "loading" hasta leer localStorage: en el servidor no existe, así no se
  // redirige a /login por error durante la hidratación.
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    const stored = sessionStore.get();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lectura única de localStorage tras montar
    setSession(stored);
    setStatus(stored ? "authenticated" : "anonymous");
  }, []);

  const logout = useCallback(() => {
    sessionStore.clear();
    queryClient.clear(); // el siguiente usuario no ve datos en caché del anterior
    setSession(null);
    setStatus("anonymous");
    void router.replace("/login");
  }, [queryClient, router]);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(
    async (username: string, password: string) => {
      const { accessToken, user } = await http<LoginResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      const next: Session = { accessToken, user };
      sessionStore.set(next);
      queryClient.clear();
      setSession(next);
      setStatus("authenticated");
    },
    [queryClient],
  );

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      user: session?.user ?? null,
      // Solo para la UI: la API valida el rol en cada petición.
      isAdmin: session?.user.role === "admin",
      login,
      logout,
    }),
    [status, session, login, logout],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession debe usarse dentro de SessionProvider");
  return ctx;
}
