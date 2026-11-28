import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { nowUtcSeconds, toIsoSeconds } from '../common/utils/dates';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductResponseDto } from './dto/product-response.dto';
import { PatchProductDto, UpdateProductDto } from './dto/update-product.dto';

const WITH_CATEGORY = {
  subCategory: { select: { categoryCode: true } },
} as const satisfies Prisma.ProductInclude;

type ProductWithCategory = Prisma.ProductGetPayload<{
  include: typeof WITH_CATEGORY;
}>;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Todos los productos, sin paginar (la tabla del Front muestra el catálogo completo). */
  async findAll(): Promise<ProductResponseDto[]> {
    const products = await this.prisma.product.findMany({
      include: WITH_CATEGORY,
      orderBy: { id: 'asc' },
    });
    return products.map(toResponse);
  }

  async findOne(id: number): Promise<ProductResponseDto> {
    return toResponse(await this.findOrThrow(id));
  }

  async create(
    dto: CreateProductDto,
    user: AuthenticatedUser,
  ): Promise<ProductResponseDto> {
    await this.assertSubCategoryBelongs(dto.categoryCode, dto.subCategoryCode);
    await this.assertUpcAvailable(dto.upcCode);

    // Auditoría: la asigna el servidor con el usuario del token y la hora UTC.
    const now = nowUtcSeconds();
    const product = await this.saveOrConflict(() =>
      this.prisma.product.create({
        data: {
          upcDescription: dto.upcDescription ?? null,
          upcCode: dto.upcCode,
          subCategoryCode: dto.subCategoryCode,
          dateAdded: now,
          addedBy: user.username,
          updatedDate: now,
          modifiedBy: user.username,
        },
        include: WITH_CATEGORY,
      }),
    );
    return toResponse(product);
  }

  /** PUT: reemplaza todos los campos editables. */
  replace(
    id: number,
    dto: UpdateProductDto,
    user: AuthenticatedUser,
  ): Promise<ProductResponseDto> {
    return this.applyUpdate(
      id,
      { ...dto, upcDescription: dto.upcDescription ?? null },
      user,
    );
  }

  /** PATCH: cambia solo los campos enviados. */
  patch(
    id: number,
    dto: PatchProductDto,
    user: AuthenticatedUser,
  ): Promise<ProductResponseDto> {
    return this.applyUpdate(id, dto, user);
  }

  async remove(id: number): Promise<void> {
    await this.findOrThrow(id);
    await this.prisma.product.delete({ where: { id } });
  }

  // ---------------------------------------------------------------------------

  private async applyUpdate(
    id: number,
    changes: {
      upcDescription?: string | null;
      upcCode?: string | null;
      categoryCode?: string | null;
      subCategoryCode?: string | null;
    },
    user: AuthenticatedUser,
  ): Promise<ProductResponseDto> {
    const current = await this.findOrThrow(id);

    // Los campos obligatorios no se pueden borrar: null equivale a "no enviado".
    const upcCode = changes.upcCode ?? current.upcCode;
    const categoryCode =
      changes.categoryCode ?? current.subCategory.categoryCode;
    const subCategoryCode = changes.subCategoryCode ?? current.subCategoryCode;

    // Se valida la combinación final: cambiar solo la categoría también se revisa.
    await this.assertSubCategoryBelongs(categoryCode, subCategoryCode);
    if (upcCode !== current.upcCode) {
      await this.assertUpcAvailable(upcCode, id);
    }

    const product = await this.saveOrConflict(() =>
      this.prisma.product.update({
        where: { id },
        data: {
          ...(changes.upcDescription !== undefined
            ? { upcDescription: changes.upcDescription }
            : {}),
          upcCode,
          subCategoryCode,
          updatedDate: nowUtcSeconds(),
          modifiedBy: user.username,
        },
        include: WITH_CATEGORY,
      }),
    );
    return toResponse(product);
  }

  private async findOrThrow(id: number): Promise<ProductWithCategory> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: WITH_CATEGORY,
    });
    if (!product) {
      throw new NotFoundException(`El producto ${id} no existe`);
    }
    return product;
  }

  /** 400 si la subcategoría no existe o no pertenece a la categoría indicada. */
  private async assertSubCategoryBelongs(
    categoryCode: string,
    subCategoryCode: string,
  ): Promise<void> {
    const subCategory = await this.prisma.subCategory.findUnique({
      where: { code: subCategoryCode },
      select: { categoryCode: true },
    });
    if (!subCategory) {
      throw fieldError(
        'subCategoryCode',
        `La subcategoría ${subCategoryCode} no existe`,
      );
    }
    if (subCategory.categoryCode !== categoryCode) {
      throw fieldError(
        'subCategoryCode',
        `La subcategoría ${subCategoryCode} no pertenece a la categoría ${categoryCode}`,
      );
    }
  }

  private async assertUpcAvailable(
    upcCode: string,
    exceptId?: number,
  ): Promise<void> {
    const existing = await this.prisma.product.findUnique({
      where: { upcCode },
      select: { id: true },
    });
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(
        `El código UPC ${upcCode} ya está registrado`,
      );
    }
  }

  /** La consulta previa da un mensaje claro; el UNIQUE de la base cubre la carrera entre peticiones. */
  private async saveOrConflict<T>(save: () => Promise<T>): Promise<T> {
    try {
      return await save();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('El código UPC ya está registrado');
      }
      throw error;
    }
  }
}

/** Mismo formato que los errores del ValidationPipe: { message, errors: [{ field, messages }] }. */
function fieldError(field: string, message: string): BadRequestException {
  return new BadRequestException({
    message: 'Los datos enviados no son válidos',
    errors: [{ field, messages: [message] }],
  });
}

function toResponse({
  subCategory,
  dateAdded,
  updatedDate,
  ...product
}: ProductWithCategory): ProductResponseDto {
  return {
    id: product.id,
    sourceId: product.sourceId,
    upcDescription: product.upcDescription,
    upcCode: product.upcCode,
    categoryCode: subCategory.categoryCode,
    subCategoryCode: product.subCategoryCode,
    dateAdded: toIsoSeconds(dateAdded),
    addedBy: product.addedBy,
    updatedDate: toIsoSeconds(updatedDate),
    modifiedBy: product.modifiedBy,
  };
}
