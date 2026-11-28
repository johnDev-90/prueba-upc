import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { paginate, Paginated } from '../common/dto/pagination-query.dto';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { ListProductsQueryDto } from './dto/list-products-query.dto';
import { ProductResponseDto } from './dto/product-response.dto';
import { UpdateProductDto } from './dto/update-product.dto';

const WITH_CATEGORY = {
  subCategory: { select: { categoryCode: true } },
} as const satisfies Prisma.ProductInclude;

type ProductWithCategory = Prisma.ProductGetPayload<{
  include: typeof WITH_CATEGORY;
}>;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    query: ListProductsQueryDto,
  ): Promise<Paginated<ProductResponseDto>> {
    const where = this.buildWhere(query);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: WITH_CATEGORY,
        orderBy: { id: 'asc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);
    return paginate(rows.map(toResponse), total, query);
  }

  async findOne(id: number): Promise<ProductResponseDto> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: WITH_CATEGORY,
    });
    if (!product) {
      throw new NotFoundException(`El producto ${id} no existe`);
    }
    return toResponse(product);
  }

  async create(
    dto: CreateProductDto,
    user: AuthenticatedUser,
  ): Promise<ProductResponseDto> {
    await this.assertSubCategoryExists(dto.subCategoryCode);
    await this.assertUpcAvailable(dto.upcCode);

    // Fechas y usuario de auditoría los pone el servidor, no el cliente.
    const now = new Date();
    const product = await this.saveOrConflict(() =>
      this.prisma.product.create({
        data: {
          upcDescription: dto.upcDescription,
          upcCode: dto.upcCode,
          subCategoryCode: dto.subCategoryCode,
          dateAdded: now,
          updatedDate: now,
          addedBy: user.username,
          modifiedBy: user.username,
        },
        include: WITH_CATEGORY,
      }),
    );
    return toResponse(product);
  }

  async update(
    id: number,
    dto: UpdateProductDto,
    user: AuthenticatedUser,
  ): Promise<ProductResponseDto> {
    await this.findOne(id);
    await this.assertSubCategoryExists(dto.subCategoryCode);
    await this.assertUpcAvailable(dto.upcCode, id);

    const product = await this.saveOrConflict(() =>
      this.prisma.product.update({
        where: { id },
        data: {
          upcDescription: dto.upcDescription,
          upcCode: dto.upcCode,
          subCategoryCode: dto.subCategoryCode,
          updatedDate: new Date(),
          modifiedBy: user.username,
        },
        include: WITH_CATEGORY,
      }),
    );
    return toResponse(product);
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    await this.prisma.product.delete({ where: { id } });
  }

  private buildWhere({
    search,
    categoryCode,
    subCategoryCode,
  }: ListProductsQueryDto): Prisma.ProductWhereInput {
    return {
      ...(subCategoryCode ? { subCategoryCode } : {}),
      ...(categoryCode ? { subCategory: { categoryCode } } : {}),
      ...(search
        ? {
            OR: [
              { upcDescription: { contains: search, mode: 'insensitive' } },
              { upcCode: { startsWith: search.replace(/\s+/g, '') } },
            ],
          }
        : {}),
    };
  }

  private async assertSubCategoryExists(code: string): Promise<void> {
    const exists = await this.prisma.subCategory.findUnique({
      where: { code },
      select: { code: true },
    });
    if (!exists) {
      throw new UnprocessableEntityException(
        `La subcategoría ${code} no existe`,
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

function toResponse({
  subCategory,
  ...product
}: ProductWithCategory): ProductResponseDto {
  return { ...product, categoryCode: subCategory.categoryCode };
}
