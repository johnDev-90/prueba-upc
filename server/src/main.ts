import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Cierra la conexión a la base (PrismaService.onModuleDestroy) al recibir SIGTERM/SIGINT.
  app.enableShutdownHooks();

  // CORS restringido al origen del Front (no "*").
  app.enableCors({
    origin: config.get<string>('CORS_ORIGIN', 'http://localhost:3001'),
  });

  await app.listen(Number(config.get('API_PORT', 3000)));
}
void bootstrap();
