import { CreateProductDto } from './create-product.dto';

/** PUT reemplaza todos los campos editables, por eso exige los mismos que la creación. */
export class UpdateProductDto extends CreateProductDto {}
