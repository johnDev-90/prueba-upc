/** Producto tal como lo devuelve la API. Fechas en YYYY-MM-DDTHH:mm:ssZ (UTC). */
export interface Product {
  id: number;
  sourceId: number | null;
  upcDescription: string | null;
  upcCode: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  addedBy: string;
  updatedDate: string;
  modifiedBy: string;
}

/** Lo que envía el formulario. La auditoría la pone el servidor. */
export interface ProductInput {
  upcDescription: string;
  upcCode: string;
  categoryCode: string;
  subCategoryCode: string;
}
