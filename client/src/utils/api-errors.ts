import { ApiError } from "@/lib/http";
import type { ProductInput } from "@/types/product";
import type { ProductFormErrors } from "@/utils/validation";

const FIELDS: (keyof ProductInput)[] = [
  "upcDescription",
  "upcCode",
  "categoryCode",
  "subCategoryCode",
];

/**
 * Traduce un error de la API a errores del formulario:
 * - 409 → campo UPC (código duplicado).
 * - 400 con errors[] → cada mensaje a su campo.
 * - Lo demás → mensaje general.
 */
export function toFormErrors(error: unknown): {
  fields: ProductFormErrors;
  general: string | null;
} {
  if (!(error instanceof ApiError)) {
    return { fields: {}, general: "Ocurrió un error inesperado" };
  }
  if (error.status === 409) {
    return { fields: { upcCode: error.message }, general: null };
  }
  const fields: ProductFormErrors = {};
  for (const fe of error.fieldErrors) {
    const field = FIELDS.find((f) => f === fe.field);
    if (field) fields[field] = fe.messages[0];
  }
  const mapped = Object.keys(fields).length > 0;
  return { fields, general: mapped ? null : error.message };
}
