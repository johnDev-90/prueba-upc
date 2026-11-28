import { PartialType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto';

/** PUT reemplaza el producto: exige los mismos campos que la creación. */
export class UpdateProductDto extends CreateProductDto {}

/** PATCH cambia solo los campos enviados (todos opcionales, mismas reglas). */
export class PatchProductDto extends PartialType(CreateProductDto) {}
