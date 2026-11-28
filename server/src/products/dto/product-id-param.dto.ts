import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class ProductIdParamDto {
  @Type(() => Number)
  @IsInt({ message: 'El id del producto debe ser un número entero' })
  @Min(1, { message: 'El id del producto debe ser mayor o igual a 1' })
  // Límite de INTEGER en PostgreSQL.
  @Max(2147483647, { message: 'El id del producto está fuera de rango' })
  id!: number;
}
