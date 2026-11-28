import { useRouter } from "next/router";
import { AdminOnly } from "@/components/AdminOnly";
import { Layout } from "@/components/Layout";
import { ProductForm } from "@/components/ProductForm";
import { RequireAuth } from "@/components/RequireAuth";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { useCreateProduct } from "@/lib/queries";

function NewProductPage() {
  const router = useRouter();
  const createProduct = useCreateProduct();

  return (
    <Layout title="Nuevo producto">
      <AdminOnly fallback={<ErrorMessage message="No tiene permisos para crear productos" />}>
        <ProductForm
          submitLabel="Crear producto"
          cancelHref="/products"
          onSubmit={async (input) => {
            const product = await createProduct.mutateAsync(input);
            await router.push(`/products/${product.id}`);
          }}
        />
      </AdminOnly>
    </Layout>
  );
}

export default function Page() {
  return (
    <RequireAuth>
      <NewProductPage />
    </RequireAuth>
  );
}
