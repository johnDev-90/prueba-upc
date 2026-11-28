import type { Session } from "@/types/user";

// Única puerta a localStorage para la sesión. La usan el SessionProvider y el
// cliente HTTP (que no es un componente de React).
const KEY = "upc.session";

function isExpired(token: string): boolean {
  try {
    const payload = token.split(".")[1];
    if (!payload) return true;
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const { exp } = JSON.parse(json) as { exp?: number };
    return typeof exp === "number" && exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

export const sessionStore = {
  get(): Session | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(KEY);
      if (!raw) return null;
      const session = JSON.parse(raw) as Session;
      if (!session.accessToken || isExpired(session.accessToken)) {
        window.localStorage.removeItem(KEY);
        return null;
      }
      return session;
    } catch {
      return null;
    }
  },
  set(session: Session): void {
    window.localStorage.setItem(KEY, JSON.stringify(session));
  },
  clear(): void {
    window.localStorage.removeItem(KEY);
  },
};
