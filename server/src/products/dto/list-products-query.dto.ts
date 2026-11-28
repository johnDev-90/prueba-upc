import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  CATEGORY_CODE_REGEX,
  Trim,
  TrimUpper,
} from '../../common/validation/transforms';

export class ListProductsQueryDto extends PaginationQueryDto {
  /** Busca en la descripción (sin distinguir mayúsculas) o por prefijo del UPC. */
  @IsOptional()
  @Trim()
  @IsString({ message: 'La búsqueda debe ser texto' })
  @MaxLength(100, {
    message: 'La búsqueda no puede superar los 100 caracteres',
  })
  search?: string;

  @IsOptional()
  @TrimUpper()
  @IsString({ message: 'El código de categoría debe ser texto' })
  @Matches(CATEGORY_CODE_REGEX, {
    message: 'El código de categoría solo admite letras, números y guiones',
  })
  categoryCode?: string;

  @IsOptional()
  @TrimUpper()
  @IsString({ message: 'El código de subcategoría debe ser texto' })
  @Matches(CATEGORY_CODE_REGEX, {
    message: 'El código de subcategoría solo admite letras, números y guiones',
  })
  subCategoryCode?: string;
}
