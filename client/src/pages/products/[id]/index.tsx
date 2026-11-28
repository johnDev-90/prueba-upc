import { useRouter } from "next/router";
import { useState } from "react";
import { AdminOnly } from "@/components/AdminOnly";
import { DeleteProductDialog } from "@/components/DeleteProductDialog";
import { Layout } from "@/components/Layout";
import { ProductDetail } from "@/components/ProductDetail";
import { RequireAuth } from "@/components/RequireAuth";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Spinner } from "@/components/ui/Spinner";
import { useProduct } from "@/lib/queries";
import { parseRouteId } from "@/utils/route";

function ProductPage() {
  const router = useRouter();
  const id = parseRouteId(router.query.id);
  const product = useProduct(id);
  const [confirming, setConfirming] = useState(false);

  return (
    <Layout title="Detalle del producto">
      {router.isReady && id === null && <ErrorMessage message="El producto no existe" />}
      {product.isLoading && <Spinner />}
      {product.isError && <ErrorMessage message={product.error.message} />}
      {product.data && (
        <div className="flex flex-col gap-4">
          <ProductDetail product={product.data} />
          <div className="flex gap-2">
            <ButtonLink href="/products" variant="secondary">
              Volver
            </ButtonLink>
            <AdminOnly>
              <ButtonLink href={`/products/${product.data.id}/edit`}>Editar</ButtonLink>
              <Button variant="danger" onClick={() => setConfirming(true)}>
                Eliminar
              </Button>
            </AdminOnly>
          </div>
          <DeleteProductDialog
            product={confirming ? product.data : null}
            onClose={() => setConfirming(false)}
            onDeleted={() => void router.push("/products")}
          />
        </div>
      )}
    </Layout>
  );
}

export default function Page() {
  return (
    <RequireAuth>
      <ProductPage />
    </RequireAuth>
  );
}
