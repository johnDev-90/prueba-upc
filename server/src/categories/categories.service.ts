import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CategoryResponseDto,
  SubCategoryResponseDto,
} from './dto/category-response.dto';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<CategoryResponseDto[]> {
    return this.prisma.category.findMany({
      select: { code: true, name: true },
      orderBy: { code: 'asc' },
    });
  }

  /** Subcategorías de una categoría; 404 si la categoría no existe. */
  async findSubCategories(code: string): Promise<SubCategoryResponseDto[]> {
    const category = await this.prisma.category.findUnique({
      where: { code },
      select: {
        subCategories: {
          select: { code: true, categoryCode: true },
          orderBy: { code: 'asc' },
        },
      },
    });
    if (!category) {
      throw new NotFoundException(`La categoría ${code} no existe`);
    }
    return category.subCategories;
  }
}
