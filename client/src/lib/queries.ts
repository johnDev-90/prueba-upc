import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/http";
import type { Category } from "@/types/category";
import type { Product, ProductInput } from "@/types/product";
import type { SubCategory } from "@/types/subcategory";

export const keys = {
  products: ["products"] as const,
  product: (id: number) => ["products", id] as const,
  categories: ["categories"] as const,
  subcategories: (categoryCode: string) => ["subcategories", categoryCode] as const,
};

export function useProducts() {
  return useQuery({
    queryKey: keys.products,
    queryFn: () => http<Product[]>("/products"),
  });
}

export function useProduct(id: number | null) {
  return useQuery({
    queryKey: keys.product(id ?? 0),
    queryFn: () => http<Product>(`/products/${id}`),
    enabled: id !== null,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: keys.categories,
    queryFn: () => http<Category[]>("/categories"),
    staleTime: 10 * 60 * 1000, // casi no cambian
  });
}

/** HU-E3: al cambiar la categoría cambia la clave y se recargan las subcategorías. */
export function useSubcategories(categoryCode: string) {
  return useQuery({
    queryKey: keys.subcategories(categoryCode),
    queryFn: () =>
      http<SubCategory[]>(
        `/categories/${encodeURIComponent(categoryCode)}/subcategories`,
      ),
    enabled: !!categoryCode,
    staleTime: 10 * 60 * 1000,
  });
}

function toBody(input: ProductInput): string {
  return JSON.stringify({
    upcDescription: input.upcDescription.trim() || undefined,
    upcCode: input.upcCode.replace(/\s+/g, ""),
    categoryCode: input.categoryCode,
    subCategoryCode: input.subCategoryCode,
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProductInput) =>
      http<Product>("/products", { method: "POST", body: toBody(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.products }),
  });
}

export function useUpdateProduct(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProductInput) =>
      http<Product>(`/products/${id}`, { method: "PUT", body: toBody(input) }),
    // ['products'] es prefijo de ['products', id]: invalida lista y detalle.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.products }),
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => http<void>(`/products/${id}`, { method: "DELETE" }),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: keys.product(id) });
      return queryClient.invalidateQueries({ queryKey: keys.products });
    },
  });
}
