export class ProductResponseDto {
  id!: number;
  sourceId!: number | null;
  upcDescription!: string | null;
  upcCode!: string;
  /** Se obtiene a través de la subcategoría; el producto no la guarda. */
  categoryCode!: string;
  subCategoryCode!: string;
  /** YYYY-MM-DDTHH:mm:ssZ (UTC) */
  dateAdded!: string;
  addedBy!: string;
  /** YYYY-MM-DDTHH:mm:ssZ (UTC) */
  updatedDate!: string;
  modifiedBy!: string;
}
