import type { ProductInput } from "@/types/product";

export type ProductFormErrors = Partial<Record<keyof ProductInput, string>>;

export const UPC_REGEX = /^\d{12}$/;

/** Misma regla que la API; la validación final la hace el servidor. */
export function validateProduct(input: ProductInput): ProductFormErrors {
  const errors: ProductFormErrors = {};
  const upc = input.upcCode.replace(/\s+/g, "");
  if (!upc) errors.upcCode = "El código UPC es obligatorio";
  else if (!UPC_REGEX.test(upc))
    errors.upcCode = "El código UPC debe tener exactamente 12 dígitos";
  if (!input.categoryCode) errors.categoryCode = "La categoría es obligatoria";
  if (!input.subCategoryCode)
    errors.subCategoryCode = "La subcategoría es obligatoria";
  if (input.upcDescription.length > 255)
    errors.upcDescription = "La descripción no puede superar los 255 caracteres";
  return errors;
}

export function hasErrors(errors: ProductFormErrors): boolean {
  return Object.values(errors).some(Boolean);
}
