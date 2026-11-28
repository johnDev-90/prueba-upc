import { resolve } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { compareSync } from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { LoadService } from './load.service';

const CSV_PATH = resolve(__dirname, '..', '..', '..', 'data', 'productos.csv');

type Row = Record<string, unknown>;

/**
 * Base en memoria con lo mínimo que usa LoadService:
 * findMany({ where: { campo: { in } } }) y createMany({ data, skipDuplicates }).
 */
function createFakeDb() {
  const tables: Record<string, Row[]> = {
    user: [],
    category: [],
    subCategory: [],
    product: [],
    loadRejection: [],
  };
  const keyOf: Record<string, (r: Row) => string> = {
    user: (r) => String(r.username),
    category: (r) => String(r.code),
    subCategory: (r) => String(r.code),
    product: (r) => String(r.upcCode),
    loadRejection: (r) => `${String(r.lineNumber)}|${String(r.rawRow)}`,
  };

  const model = (name: string) => ({
    findMany: ({ where }: { where: Record<string, { in: unknown[] }> }) => {
      const [field, { in: values }] = Object.entries(where)[0];
      return Promise.resolve(
        tables[name].filter((r) => values.includes(r[field])),
      );
    },
    createMany: ({ data }: { data: Row[] }) => {
      const keys = new Set(tables[name].map(keyOf[name]));
      let count = 0;
      for (const row of data) {
        if (keys.has(keyOf[name](row))) continue; // skipDuplicates
        keys.add(keyOf[name](row));
        tables[name].push({ id: tables[name].length + 1, ...row });
        count++;
      }
      return Promise.resolve({ count });
    },
  });

  const tx = Object.fromEntries(Object.keys(tables).map((n) => [n, model(n)]));
  const prisma = {
    $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
  } as unknown as PrismaService;
  return { prisma, tables };
}

describe('LoadService con data/productos.csv', () => {
  const config = { get: () => CSV_PATH } as unknown as ConfigService;

  it('valida, carga y registra los rechazos con su motivo', async () => {
    const { prisma, tables } = createFakeDb();
    const summary = await new LoadService(prisma, config).loadCsv();

    expect(summary.rows).toEqual({ total: 120, valid: 107, rejected: 13 });
    expect(summary.rejected.map((r) => r.line)).toEqual([
      11, // UPC duplicado (línea 10)
      17, // fila idéntica a la 3
      32, // UPC de 11 dígitos
      39, // notación científica
      45, // letra O en el UPC
      76, // descripción vacía
      81, // LAC-LEC no pertenece a BEB
      86, // categoría vacía
      91, // subcategoría vacía
      101, // 2026-02-30
      106, // fecha no ISO
      111, // UpdatedDate < DateAdded
      116, // 10 columnas
    ]);
    expect(tables.loadRejection).toHaveLength(13);
    expect(summary.products).toEqual({ created: 107, existing: 0 });
    expect(summary.categories.existing).toBe(0);
    expect(summary.subCategories.existing).toBe(0);

    // Se cargan con advertencia: dígito verificador (49),
    // minúsculas (62) e Id 50 repetido (96).
    expect([...new Set(summary.warnings.map((w) => w.line))]).toEqual([
      49, 62, 96,
    ]);

    const upcs = tables.product.map((p) => p.upcCode as string);
    expect(upcs).toContain('010433218194'); // conserva el cero inicial
    expect(tables.category.every((c) => c.name === undefined)).toBe(true); // no inventa nombres

    // Usuarios con hash bcrypt, nunca en texto plano.
    expect(summary.users).toEqual({ created: 2, existing: 0 });
    const admin = tables.user.find((u) => u.username === 'admin@prueba.local');
    expect(admin?.role).toBe('admin');
    expect(admin?.passwordHash).not.toBe('Admin123!');
    expect(compareSync('Admin123!', admin?.passwordHash as string)).toBe(true);
  });

  it('es idempotente: la segunda ejecución no crea ni duplica nada', async () => {
    const { prisma, tables } = createFakeDb();
    const service = new LoadService(prisma, config);
    const first = await service.loadCsv();
    const second = await service.loadCsv();

    expect(second.products).toEqual({ created: 0, existing: 107 });
    expect(second.categories).toEqual({
      created: 0,
      existing: first.categories.created,
    });
    expect(second.subCategories).toEqual({
      created: 0,
      existing: first.subCategories.created,
    });
    expect(second.users).toEqual({ created: 0, existing: 2 });
    expect(tables.product).toHaveLength(107);
    expect(tables.user).toHaveLength(2);
    expect(tables.loadRejection).toHaveLength(13);
  });
});
