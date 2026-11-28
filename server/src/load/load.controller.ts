import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { Paginated } from '../common/dto/pagination-query.dto';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { LoadRejectionsQueryDto } from './dto/load-rejections-query.dto';
import {
  LoadRejectionResponseDto,
  LoadSummaryDto,
} from './dto/load-summary.dto';
import { LoadService } from './load.service';

@Controller('load')
export class LoadController {
  constructor(private readonly loadService: LoadService) {}

  // Sin token, como pide la prueba. Es seguro repetirla: no sobrescribe datos existentes.
  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  load(): Promise<LoadSummaryDto> {
    return this.loadService.loadCsv();
  }

  @Roles('admin')
  @Get('rejections')
  findRejections(
    @Query() query: LoadRejectionsQueryDto,
  ): Promise<Paginated<LoadRejectionResponseDto>> {
    return this.loadService.findRejections(query);
  }
}
