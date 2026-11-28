import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import type { ErrorResponseBody } from '../src/common/filters/all-exceptions.filter';
import { PrismaService } from '../src/prisma/prisma.service';

const NOW = new Date('2026-11-27T10:00:00Z');
const storedProduct = {
  id: 1,
  sourceId: null,
  upcDescription: 'Leche',
  upcCode: '010433218194',
  subCategoryCode: 'LAC-LEC',
  subCategory: { categoryCode: 'LAC' },
  dateAdded: NOW,
  updatedDate: NOW,
  addedBy: 'a',
  modifiedBy: 'a',
};

/**
 * Prueba el cableado global (ValidationPipe, filtro de errores, guards) y los
 * contratos de products sin base de datos: PrismaService se reemplaza por un doble.
 */
describe('API (e2e, sin base de datos)', () => {
  let app: INestApplication<App>;
  let adminToken: string;
  let managerToken: string;

  const prismaMock = {
    $queryRaw: jest.fn(),
    user: { findUnique: jest.fn() },
    subCategory: { findUnique: jest.fn() },
    product: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  const validBody = {
    upcDescription: 'Leche',
    upcCode: '010433218194',
    categoryCode: 'LAC',
    subCategoryCode: 'LAC-LEC',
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

  beforeEach(() => {
    jest.resetAllMocks();
    prismaMock.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.product.findUnique.mockResolvedValue(null);
    prismaMock.subCategory.findUnique.mockResolvedValue({
      categoryCode: 'LAC',
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  type Body = { body: ErrorResponseBody };

  it('GET /health es público', () =>
    http()
      .get('/health')
      .expect(200)
      .expect(({ body }: { body: { status: string; timestamp: string } }) => {
        expect(body.status).toBe('ok');
        expect(body.timestamp).toMatch(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/,
        );
      }));

  it('sin token responde 401 en español', () =>
    http()
      .get('/products')
      .expect(401)
      .expect(({ body }: Body) =>
        expect(body.message).toBe('Token de acceso requerido'),
      ));

  it('POST /auth/login valida el body con mensajes en español', () =>
    http()
      .post('/auth/login')
      .send({ username: '' })
      .expect(400)
      .expect(({ body }: Body) => {
        expect(body.message).toBe('Los datos enviados no son válidos');
        expect(body.errors).toEqual(
          expect.arrayContaining([
            { field: 'username', messages: ['El usuario es obligatorio'] },
            expect.objectContaining({ field: 'password' }),
          ]),
        );
      }));

  it('POST /auth/login con credenciales incorrectas da un mensaje genérico', () =>
    http()
      .post('/auth/login')
      .send({ username: 'nadie', password: 'x' })
      .expect(401)
      .expect(({ body }: Body) =>
        expect(body.message).toBe('Usuario o contraseña incorrectos'),
      ));

  describe('products', () => {
    it('GET /products devuelve todos, con fechas YYYY-MM-DDTHH:mm:ssZ', async () => {
      prismaMock.product.findMany.mockResolvedValue([storedProduct]);
      await http()
        .get('/products')
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200)
        .expect(({ body }: { body: Record<string, unknown>[] }) => {
          expect(body).toHaveLength(1);
          expect(body[0]).toMatchObject({
            categoryCode: 'LAC',
            dateAdded: '2026-11-27T10:00:00Z',
          });
        });
      // Sin paginar: no se envían skip/take.
      expect(prismaMock.product.findMany).toHaveBeenCalledWith(
        expect.not.objectContaining({ take: expect.anything() as unknown }),
      );
    });

    it('id no numérico → 404', () =>
      http()
        .get('/products/abc')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404)
        .expect(({ body }: Body) =>
          expect(body.message).toBe('El producto no existe'),
        ));

    it('id inexistente → 404', () =>
      http()
        .get('/products/999')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404));

    it('faltan obligatorios → 400 con un error por campo', () =>
      http()
        .post('/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ upcCode: 10433218194 })
        .expect(400)
        .expect(({ body }: Body) =>
          expect(body.errors?.map((e) => e.field).sort()).toEqual([
            'categoryCode',
            'subCategoryCode',
            'upcCode',
          ]),
        ));

    it('subcategoría inexistente → 400', () => {
      prismaMock.subCategory.findUnique.mockResolvedValue(null);
      return http()
        .post('/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validBody)
        .expect(400)
        .expect(({ body }: Body) =>
          expect(body.errors).toEqual([
            {
              field: 'subCategoryCode',
              messages: ['La subcategoría LAC-LEC no existe'],
            },
          ]),
        );
    });

    it('subcategoría de otra categoría → 400', () =>
      http()
        .post('/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validBody, categoryCode: 'BEB' })
        .expect(400)
        .expect(({ body }: Body) =>
          expect(body.errors?.[0].messages[0]).toBe(
            'La subcategoría LAC-LEC no pertenece a la categoría BEB',
          ),
        ));

    it('UPC repetido → 409', () => {
      prismaMock.product.findUnique.mockResolvedValue({ id: 7 });
      return http()
        .post('/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validBody)
        .expect(409)
        .expect(({ body }: Body) =>
          expect(body.message).toBe(
            'El código UPC 010433218194 ya está registrado',
          ),
        );
    });

    it('la auditoría la pone el servidor: lo que envía el cliente se descarta', async () => {
      prismaMock.product.create.mockResolvedValue(storedProduct);
      await http()
        .post('/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validBody,
          addedBy: 'hacker',
          modifiedBy: 'hacker',
          dateAdded: '2000-01-01T00:00:00Z',
        })
        .expect(201);
      const [{ data }] = prismaMock.product.create.mock.calls[0] as [
        { data: { addedBy: string; dateAdded: Date } },
      ];
      expect(data.addedBy).toBe('a'); // usuario del token
      expect(data.dateAdded.getUTCFullYear()).toBeGreaterThan(2000);
      expect(data.dateAdded.getUTCMilliseconds()).toBe(0);
    });

    it.each([
      ['POST', '/products'],
      ['PUT', '/products/1'],
      ['PATCH', '/products/1'],
      ['DELETE', '/products/1'],
      ['GET', '/products/1/delete'],
    ])('manager no puede escribir: %s %s → 403', (method, url) =>
      http()
        [method.toLowerCase() as 'post'](url)
        .set('Authorization', `Bearer ${managerToken}`)
        .send(validBody)
        .expect(403),
    );
  });

  it('error inesperado → 500 genérico con errorId', async () => {
    prismaMock.product.findMany.mockRejectedValue(
      new Error('detalle interno que no debe salir'),
    );
    await http()
      .get('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(500)
      .expect(({ body }: Body) => {
        expect(body.message).toBe('Ocurrió un error inesperado');
        expect(body.errorId).toMatch(/^[0-9a-f-]{36}$/);
        expect(JSON.stringify(body)).not.toContain('detalle interno');
      });
  });

  it('ruta inexistente → 404 sin mensaje en inglés', () =>
    http()
      .get('/no-existe')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404)
      .expect(({ body }: Body) =>
        expect(body.message).toBe('Recurso no encontrado'),
      ));
});
