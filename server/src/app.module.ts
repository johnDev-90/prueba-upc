import { resolve } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { createValidationPipe } from './common/validation/validation.pipe';
import { HealthModule } from './health/health.module';
import { LoadModule } from './load/load.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';

@Module({
  imports: [
    // Un solo .env en la raíz del repositorio, compartido con el Front.
    // Los scripts se ejecutan desde server/, por eso la ruta es ../.env
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: resolve(process.cwd(), '..', '.env'),
    }),
    PrismaModule,
    AuthModule,
    HealthModule,
    CategoriesModule,
    ProductsModule,
    LoadModule,
  ],
  providers: [
    // Registrados aquí (y no en main.ts) para que también apliquen en las pruebas e2e.
    { provide: APP_PIPE, useFactory: createValidationPipe },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    // Orden: primero autenticación (JWT), luego autorización (roles).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
