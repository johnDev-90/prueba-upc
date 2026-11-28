export class SubCategoryResponseDto {
  code!: string;
  categoryCode!: string;
}

export class CategoryResponseDto {
  code!: string;
  name!: string | null;
  subCategories!: SubCategoryResponseDto[];
}
