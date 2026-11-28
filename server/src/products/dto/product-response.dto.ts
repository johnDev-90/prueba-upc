export class ProductResponseDto {
  id!: number;
  sourceId!: number | null;
  upcDescription!: string;
  upcCode!: string;
  subCategoryCode!: string;
  /** Se obtiene a través de la subcategoría; el producto no la guarda. */
  categoryCode!: string;
  dateAdded!: Date;
  updatedDate!: Date;
  addedBy!: string;
  modifiedBy!: string;
}
