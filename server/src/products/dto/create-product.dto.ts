import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  CATEGORY_CODE_REGEX,
  Trim,
  TrimUpper,
} from '../../common/validation/transforms';

/**
 * Datos que envía el cliente. La auditoría (dateAdded, addedBy, updatedDate,
 * modifiedBy) la pone el servidor: si llega en el body, el ValidationPipe
 * (whitelist) la descarta.
 *
 * Orden de los decoradores: class-validator los evalúa de ABAJO hacia ARRIBA y,
 * con stopAtFirstError, informa solo el primero que falla. Por eso "obligatorio"
 * va al final (se revisa primero) y el formato arriba.
 */
export class CreateProductDto {
  @MaxLength(255, {
    message: 'La descripción no puede superar los 255 caracteres',
  })
  @IsString({ message: 'La descripción debe ser texto' })
  @Trim()
  @IsOptional()
  upcDescription?: string;

  // Texto, no número: se conservan los ceros a la izquierda. Se quitan espacios.
  @Matches(/^\d{12}$/, {
    message: 'El código UPC debe tener exactamente 12 dígitos',
  })
  @IsString({ message: 'El código UPC debe enviarse como texto' })
  @IsNotEmpty({ message: 'El código UPC es obligatorio' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\s+/g, '') : value,
  )
  upcCode!: string;

  @Matches(CATEGORY_CODE_REGEX, {
    message: 'El código de categoría solo admite letras, números y guiones',
  })
  @MaxLength(20, {
    message: 'El código de categoría no puede superar los 20 caracteres',
  })
  @IsString({ message: 'El código de categoría debe ser texto' })
  @IsNotEmpty({ message: 'El código de categoría es obligatorio' })
  @TrimUpper()
  categoryCode!: string;

  @Matches(CATEGORY_CODE_REGEX, {
    message: 'El código de subcategoría solo admite letras, números y guiones',
  })
  @MaxLength(20, {
    message: 'El código de subcategoría no puede superar los 20 caracteres',
  })
  @IsString({ message: 'El código de subcategoría debe ser texto' })
  @IsNotEmpty({ message: 'El código de subcategoría es obligatorio' })
  @TrimUpper()
  subCategoryCode!: string;
}
