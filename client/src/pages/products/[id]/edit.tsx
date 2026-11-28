import { useRouter } from "next/router";
import { AdminOnly } from "@/components/AdminOnly";
import { Layout } from "@/components/Layout";
import { ProductForm } from "@/components/ProductForm";
import { RequireAuth } from "@/components/RequireAuth";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Spinner } from "@/components/ui/Spinner";
import { useProduct, useUpdateProduct } from "@/lib/queries";
import { parseRouteId } from "@/utils/route";

function EditForm({ id }: { id: number }) {
  const router = useRouter();
  const product = useProduct(id);
  const updateProduct = useUpdateProduct(id);

  if (product.isLoading) return <Spinner />;
  if (product.isError) return <ErrorMessage message={product.error.message} />;
  if (!product.data) return null;

  const p = product.data;
  return (
    <ProductForm
      // key: si cambia el producto, el formulario se reinicia con sus valores.
      key={p.id}
      initial={{
        upcDescription: p.upcDescription ?? "",
        upcCode: p.upcCode,
        categoryCode: p.categoryCode,
        subCategoryCode: p.subCategoryCode,
      }}
      submitLabel="Guardar cambios"
      cancelHref={`/products/${p.id}`}
      onSubmit={async (input) => {
        await updateProduct.mutateAsync(input);
        await router.push(`/products/${p.id}`);
      }}
    />
  );
}

function EditProductPage() {
  const router = useRouter();
  const id = parseRouteId(router.query.id);

  return (
    <Layout title="Editar producto">
      <AdminOnly fallback={<ErrorMessage message="No tiene permisos para editar productos" />}>
        {id !== null ? (
          <EditForm id={id} />
        ) : (
          router.isReady && <ErrorMessage message="El producto no existe" />
        )}
      </AdminOnly>
    </Layout>
  );
}

export default function Page() {
  return (
    <RequireAuth>
      <EditProductPage />
    </RequireAuth>
  );
}
