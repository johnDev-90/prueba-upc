import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import {
  CATEGORY_CODE_REGEX,
  TrimUpper,
} from '../../common/validation/transforms';

// Los decoradores se evalúan de abajo hacia arriba (ver CreateProductDto).
export class CategoryCodeParamDto {
  @Matches(CATEGORY_CODE_REGEX, {
    message: 'El código de categoría solo admite letras, números y guiones',
  })
  @MaxLength(20, {
    message: 'El código de categoría no puede superar los 20 caracteres',
  })
  @IsString({ message: 'El código de categoría debe ser texto' })
  @IsNotEmpty({ message: 'El código de categoría es obligatorio' })
  @TrimUpper()
  code!: string;
}
