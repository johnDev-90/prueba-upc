import Head from "next/head";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { useSession } from "@/lib/session";

export function Layout({ title, children }: { title: string; children: ReactNode }) {
  const { user, logout } = useSession();
  return (
    <>
      <Head>
        <title>{`${title} · Catálogo UPC`}</title>
      </Head>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/products" className="font-semibold">
            Catálogo UPC
          </Link>
          {user && (
            <div className="flex items-center gap-3 text-sm">
              <span className="text-slate-600">
                {user.username}{" "}
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs uppercase">
                  {user.role}
                </span>
              </span>
              <Button variant="secondary" onClick={logout}>
                Cerrar sesión
              </Button>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <h1 className="mb-4 text-xl font-semibold">{title}</h1>
        {children}
      </main>
    </>
  );
}
