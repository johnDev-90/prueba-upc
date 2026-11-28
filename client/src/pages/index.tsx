import { useRouter } from "next/router";
import { useEffect } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { useSession } from "@/lib/session";

/** Raíz: redirige al catálogo o al login según la sesión. */
export default function Home() {
  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") void router.replace("/products");
    if (status === "anonymous") void router.replace("/login");
  }, [status, router]);

  return <Spinner />;
}
