import { Controller, Get, Param } from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { CategoriesService } from './categories.service';
import { CategoryCodeParamDto } from './dto/category-code-param.dto';
import { CategoryResponseDto } from './dto/category-response.dto';

@Roles('admin', 'manager')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  findAll(): Promise<CategoryResponseDto[]> {
    return this.categoriesService.findAll();
  }

  @Get(':code')
  findOne(
    @Param() { code }: CategoryCodeParamDto,
  ): Promise<CategoryResponseDto> {
    return this.categoriesService.findOne(code);
  }
}
