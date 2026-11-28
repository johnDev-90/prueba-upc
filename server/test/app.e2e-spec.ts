import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import type { ErrorResponseBody } from '../src/common/filters/all-exceptions.filter';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * Prueba el cableado global (ValidationPipe, filtro de errores y guards)
 * sin base de datos: PrismaService se reemplaza por un doble.
 */
describe('API (e2e, sin base de datos)', () => {
  let app: INestApplication<App>;
  let adminToken: string;
  let managerToken: string;

  const prismaMock = {
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    user: { findUnique: jest.fn().mockResolvedValue(null) },
    product: { findUnique: jest.fn().mockResolvedValue(null) },
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    const jwt = app.get(JwtService);
    adminToken = await jwt.signAsync({ sub: 1, username: 'a', role: 'admin' });
    managerToken = await jwt.signAsync({
      sub: 2,
      username: 'm',
      role: 'manager',
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health es público', () =>
    request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect(({ body }: { body: { status: string } }) =>
        expect(body).toMatchObject({ status: 'ok' }),
      ));

  it('sin token responde 401 en español', () =>
    request(app.getHttpServer())
      .get('/products')
      .expect(401)
      .expect(({ body }: { body: ErrorResponseBody }) =>
        expect(body).toMatchObject({
          statusCode: 401,
          message: 'Token de acceso requerido',
        }),
      ));

  it('POST /auth/login valida el body con mensajes en español', () =>
    request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: '', extra: 'se descarta' })
      .expect(400)
      .expect(({ body }: { body: ErrorResponseBody }) => {
        expect(body.message).toBe('Los datos enviados no son válidos');
        expect(body.errors).toEqual(
          expect.arrayContaining([
            { field: 'username', messages: ['El usuario es obligatorio'] },
            expect.objectContaining({ field: 'password' }),
          ]),
        );
      }));

  it('POST /auth/login con credenciales incorrectas da un mensaje genérico', () =>
    request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'nadie', password: 'x' })
      .expect(401)
      .expect(({ body }: { body: ErrorResponseBody }) =>
        expect(body.message).toBe('Usuario o contraseña incorrectos'),
      ));

  it('valida los params: GET /products/abc → 400', () =>
    request(app.getHttpServer())
      .get('/products/abc')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400)
      .expect(({ body }: { body: ErrorResponseBody }) =>
        expect(body.errors?.[0]).toMatchObject({ field: 'id' }),
      ));

  it('valida la query: pageSize=500 → 400', () =>
    request(app.getHttpServer())
      .get('/products?pageSize=500')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400)
      .expect(({ body }: { body: ErrorResponseBody }) =>
        expect(body.errors?.[0].messages).toContain(
          'El tamaño de página no puede superar 100',
        ),
      ));

  it('el UPC numérico o de longitud incorrecta se rechaza', () =>
    request(app.getHttpServer())
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        upcDescription: 'X',
        upcCode: 10433218194,
        subCategoryCode: 'LAC-LEC',
      })
      .expect(400)
      .expect(({ body }: { body: ErrorResponseBody }) =>
        expect(body.errors).toEqual([
          expect.objectContaining({ field: 'upcCode' }),
        ]),
      ));

  it('manager no puede crear productos → 403', () =>
    request(app.getHttpServer())
      .post('/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        upcDescription: 'X',
        upcCode: '010433218194',
        subCategoryCode: 'LAC-LEC',
      })
      .expect(403));

  it('producto inexistente → 404 en español', () =>
    request(app.getHttpServer())
      .get('/products/999')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(404)
      .expect(({ body }: { body: ErrorResponseBody }) =>
        expect(body.message).toBe('El producto 999 no existe'),
      ));

  it('ruta inexistente → 404 sin mensaje en inglés', () =>
    request(app.getHttpServer())
      .get('/no-existe')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404)
      .expect(({ body }: { body: ErrorResponseBody }) =>
        expect(body.message).toBe('Recurso no encontrado'),
      ));
});
