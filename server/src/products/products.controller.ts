import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductResponseDto } from './dto/product-response.dto';
import { PatchProductDto, UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';

// Un id no numérico responde 404, igual que uno inexistente.
const productId = new ParseIdPipe('El producto');

// Lectura: admin y manager. Escritura: solo admin (403 para manager).
@Roles('admin', 'manager')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll(): Promise<ProductResponseDto[]> {
    return this.productsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', productId) id: number): Promise<ProductResponseDto> {
    return this.productsService.findOne(id);
  }

  @Roles('admin')
  @Post()
  create(
    @Body() dto: CreateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponseDto> {
    return this.productsService.create(dto, user);
  }

  @Roles('admin')
  @Put(':id')
  replace(
    @Param('id', productId) id: number,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponseDto> {
    return this.productsService.replace(id, dto, user);
  }

  @Roles('admin')
  @Patch(':id')
  patch(
    @Param('id', productId) id: number,
    @Body() dto: PatchProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponseDto> {
    return this.productsService.patch(id, dto, user);
  }

  @Roles('admin')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', productId) id: number): Promise<void> {
    return this.productsService.remove(id);
  }

  /**
   * Contrato de la prueba: eliminar con GET. Equivale a DELETE /products/:id
   * (mismo guard de admin). Se recomienda usar DELETE; este alias existe por compatibilidad.
   */
  @Roles('admin')
  @Get(':id/delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  removeViaGet(@Param('id', productId) id: number): Promise<void> {
    return this.productsService.remove(id);
  }
}
