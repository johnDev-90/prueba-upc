import Link from "next/link";
import { AdminOnly } from "@/components/AdminOnly";
import type { Product } from "@/types/product";
import { formatDate } from "@/utils/dates";

interface ProductTableProps {
  products: Product[];
  onDelete: (product: Product) => void;
}

export function ProductTable({ products, onDelete }: ProductTableProps) {
  if (products.length === 0) {
    return <p className="py-6 text-sm text-slate-500">No hay productos para mostrar.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-3 py-2">Descripción</th>
            <th className="px-3 py-2">UPC</th>
            <th className="px-3 py-2">Categoría</th>
            <th className="px-3 py-2">SubCategoría</th>
            <th className="px-3 py-2">Fecha de alta</th>
            <th className="px-3 py-2">Modificación</th>
            <th className="px-3 py-2 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
              <td className="px-3 py-2">{p.upcDescription || <em className="text-slate-400">Sin descripción</em>}</td>
              <td className="px-3 py-2 font-mono">{p.upcCode}</td>
              <td className="px-3 py-2">{p.categoryCode}</td>
              <td className="px-3 py-2">{p.subCategoryCode}</td>
              <td className="whitespace-nowrap px-3 py-2">{formatDate(p.dateAdded)}</td>
              <td className="whitespace-nowrap px-3 py-2">{formatDate(p.updatedDate)}</td>
              <td className="whitespace-nowrap px-3 py-2 text-right">
                <div className="flex justify-end gap-3">
                  <Link href={`/products/${p.id}`} className="text-slate-700 underline">
                    Ver
                  </Link>
                  <AdminOnly>
                    <Link href={`/products/${p.id}/edit`} className="text-slate-700 underline">
                      Editar
                    </Link>
                    <button
                      type="button"
                      className="text-red-600 underline"
                      onClick={() => onDelete(p)}
                    >
                      Eliminar
                    </button>
                  </AdminOnly>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

