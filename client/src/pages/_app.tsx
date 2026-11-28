import "@/styles/globals.css";
import { QueryClientProvider } from "@tanstack/react-query";
import type { AppProps } from "next/app";
import { useState } from "react";
import { createQueryClient } from "@/lib/query-client";
import { SessionProvider } from "@/lib/session";

export default function App({ Component, pageProps }: AppProps) {
  // Un QueryClient por instancia de la app (no compartido entre peticiones SSR).
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
          <Component {...pageProps} />
        </div>
      </SessionProvider>
    </QueryClientProvider>
  );
}
