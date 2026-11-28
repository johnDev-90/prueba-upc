import { useMemo, useState } from "react";
import { AdminOnly } from "@/components/AdminOnly";
import { DeleteProductDialog } from "@/components/DeleteProductDialog";
import { Layout } from "@/components/Layout";
import { ProductTable } from "@/components/ProductTable";
import { RequireAuth } from "@/components/RequireAuth";
import { ButtonLink } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { useProducts } from "@/lib/queries";
import type { Product } from "@/types/product";

function ProductsPage() {
  const products = useProducts();
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState<Product | null>(null);

  // Filtro en el cliente: la tabla ya tiene todo el catálogo.
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = products.data ?? [];
    if (!term) return list;
    return list.filter((p) =>
      [p.upcDescription ?? "", p.upcCode, p.categoryCode, p.subCategoryCode].some((v) =>
        v.toLowerCase().includes(term),
      ),
    );
  }, [products.data, search]);

  return (
    <Layout title="Productos">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-xs">
          <Input
            type="search"
            placeholder="Buscar por descripción, UPC o categoría"
            aria-label="Buscar productos"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <AdminOnly>
          <ButtonLink href="/products/new">Nuevo producto</ButtonLink>
        </AdminOnly>
      </div>

      {products.isLoading && <Spinner />}
      {products.isError && <ErrorMessage message={products.error.message} />}
      {products.data && (
        <>
          <p className="mb-2 text-xs text-slate-500">
            {filtered.length} de {products.data.length} productos
          </p>
          <ProductTable products={filtered} onDelete={setToDelete} />
        </>
      )}

      <DeleteProductDialog product={toDelete} onClose={() => setToDelete(null)} />
    </Layout>
  );
}

export default function Page() {
  return (
    <RequireAuth>
      <ProductsPage />
    </RequireAuth>
  );
}
