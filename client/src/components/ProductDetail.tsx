import type { Product } from "@/types/product";
import { formatDate } from "@/utils/dates";

export function ProductDetail({ product }: { product: Product }) {
  const rows: [string, string][] = [
    ["Descripción", product.upcDescription || "Sin descripción"],
    ["Código UPC", product.upcCode],
    ["Categoría", product.categoryCode],
    ["SubCategoría", product.subCategoryCode],
    ["Fecha de alta", formatDate(product.dateAdded)],
    ["Creado por", product.addedBy],
    ["Última modificación", formatDate(product.updatedDate)],
    ["Modificado por", product.modifiedBy],
  ];
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 rounded-lg border border-slate-200 bg-white p-5 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs uppercase text-slate-500">{label}</dt>
          <dd className="text-sm">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
