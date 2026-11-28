import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import {
  CATEGORY_CODE_REGEX,
  Trim,
  TrimUpper,
} from '../../common/validation/transforms';

/**
 * Datos que envía el cliente. Las fechas y el usuario de auditoría
 * (dateAdded, updatedDate, addedBy, modifiedBy) los pone el servidor.
 */
export class CreateProductDto {
  @Trim()
  @IsString({ message: 'La descripción debe ser texto' })
  @IsNotEmpty({ message: 'La descripción es obligatoria' })
  @MaxLength(255, {
    message: 'La descripción no puede superar los 255 caracteres',
  })
  upcDescription!: string;

  // Texto, no número: se conservan los ceros a la izquierda. Se quitan espacios internos.
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\s+/g, '') : value,
  )
  @IsString({ message: 'El código UPC debe enviarse como texto' })
  @Matches(/^\d{12}$/, {
    message: 'El código UPC debe tener exactamente 12 dígitos',
  })
  upcCode!: string;

  @TrimUpper()
  @IsString({ message: 'El código de subcategoría debe ser texto' })
  @IsNotEmpty({ message: 'El código de subcategoría es obligatorio' })
  @MaxLength(20, {
    message: 'El código de subcategoría no puede superar los 20 caracteres',
  })
  @Matches(CATEGORY_CODE_REGEX, {
    message: 'El código de subcategoría solo admite letras, números y guiones',
  })
  subCategoryCode!: string;
}
