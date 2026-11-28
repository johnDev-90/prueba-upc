import { Controller, Get, Param } from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { CategoriesService } from './categories.service';
import { CategoryCodeParamDto } from './dto/category-code-param.dto';
import {
  CategoryResponseDto,
  SubCategoryResponseDto,
} from './dto/category-response.dto';

// Solo lectura, para admin y manager.
@Roles('admin', 'manager')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  findAll(): Promise<CategoryResponseDto[]> {
    return this.categoriesService.findAll();
  }

  @Get(':code/subcategories')
  findSubCategories(
    @Param() { code }: CategoryCodeParamDto,
  ): Promise<SubCategoryResponseDto[]> {
    return this.categoriesService.findSubCategories(code);
  }
}
