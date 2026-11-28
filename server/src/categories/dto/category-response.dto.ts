export class CategoryResponseDto {
  code!: string;
  /** El CSV no trae nombres: puede ser null. */
  name!: string | null;
}

export class SubCategoryResponseDto {
  code!: string;
  categoryCode!: string;
}
