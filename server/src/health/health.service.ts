import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { toIsoSeconds } from '../common/utils/dates';
import { PrismaService } from '../prisma/prisma.service';
import { HealthResponseDto } from './dto/health-response.dto';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthResponseDto> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      this.logger.error('La base de datos no responde', (error as Error).stack);
      throw new ServiceUnavailableException('La base de datos no responde');
    }
    return {
      status: 'ok',
      database: 'up',
      timestamp: toIsoSeconds(new Date()),
    };
  }
}
