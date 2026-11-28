/**
 * Carga del CSV desde la línea de comandos: `npm run load` (desde server/).
 * Usa el mismo LoadService que POST /load, sin levantar el servidor HTTP.
 */
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { LoadService } from './load.service';

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    const summary = await app.get(LoadService).loadCsv();
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  new Logger('LoadCli').error(
    'La carga falló; no se aplicó ningún cambio',
    error instanceof Error ? error.stack : String(error),
  );
  process.exitCode = 1;
});
