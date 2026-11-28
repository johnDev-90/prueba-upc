import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CategoryResponseDto } from './dto/category-response.dto';

const WITH_SUBCATEGORIES = {
  subCategories: { orderBy: { code: 'asc' } },
} as const;

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<CategoryResponseDto[]> {
    return this.prisma.category.findMany({
      include: WITH_SUBCATEGORIES,
      orderBy: { code: 'asc' },
    });
  }

  async findOne(code: string): Promise<CategoryResponseDto> {
    const category = await this.prisma.category.findUnique({
      where: { code },
      include: WITH_SUBCATEGORIES,
    });
    if (!category) {
      throw new NotFoundException(`La categoría ${code} no existe`);
    }
    return category;
  }
}
