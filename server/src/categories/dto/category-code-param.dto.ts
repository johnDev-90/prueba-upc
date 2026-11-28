import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import {
  CATEGORY_CODE_REGEX,
  TrimUpper,
} from '../../common/validation/transforms';

export class CategoryCodeParamDto {
  @TrimUpper()
  @IsString({ message: 'El código de categoría debe ser texto' })
  @IsNotEmpty({ message: 'El código de categoría es obligatorio' })
  @MaxLength(20, {
    message: 'El código de categoría no puede superar los 20 caracteres',
  })
  @Matches(CATEGORY_CODE_REGEX, {
    message: 'El código de categoría solo admite letras, números y guiones',
  })
  code!: string;
}
