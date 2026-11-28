import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import {
  Injectable,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hash } from 'bcryptjs';
import { parse } from 'csv-parse/sync';
import { paginate, Paginated } from '../common/dto/pagination-query.dto';
import { toIsoSeconds } from '../common/utils/dates';
import { PrismaService } from '../prisma/prisma.service';
import { LoadRejectionsQueryDto } from './dto/load-rejections-query.dto';
import {
  LoadCountDto,
  LoadIssueDto,
  LoadRejectionResponseDto,
  LoadSummaryDto,
} from './dto/load-summary.dto';
import { BCRYPT_ROUNDS, SEED_USERS } from './seed-users';

const EXPECTED_HEADER = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

// Solo ISO 8601 en UTC: 2026-01-19T13:52:50Z (milisegundos opcionales).
const ISO_UTC_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?Z$/;
const CODE_REGEX = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;

// Longitudes de las columnas en la base: lo que no cabe se rechaza, no se recorta.
const MAX = { description: 255, code: 20, user: 50 } as const;

interface CsvRecord {
  record: string[];
  raw: string;
  info: { lines: number };
}

interface ParsedRows {
  records: CsvRecord[];
  rawByLine: Map<number, string>;
}

interface ValidRow {
  line: number;
  sourceId: number;
  upcDescription: string;
  upcCode: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: Date;
  updatedDate: Date;
  addedBy: string;
  modifiedBy: string;
}

interface Rejection {
  line: number;
  raw: string;
  reason: string;
}

type RowResult = { row: ValidRow; warnings: string[] } | { reason: string };

/**
 * Carga idempotente del CSV, en una sola transacción:
 * - Crea categorías, subcategorías y productos que no existan. Llave natural del producto: UPC.
 * - Lo que ya existe no se modifica, así que repetir la carga no cambia nada.
 * - Las filas inválidas o duplicadas quedan en load_rejection con su línea, la fila original y el motivo.
 * - Crea los usuarios iniciales (admin y manager) si no existen.
 */
@Injectable()
export class LoadService {
  private readonly logger = new Logger(LoadService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async loadCsv(): Promise<LoadSummaryDto> {
    const path = this.config.get<string>(
      'LOAD_CSV_PATH',
      resolve(process.cwd(), '..', 'data', 'productos.csv'),
    );
    const { rows, parseErrors } = this.parseFile(await this.readCsv(path));
    const rejections: Rejection[] = [...parseErrors];
    const warnings: LoadIssueDto[] = [];

    // 1. Validación fila por fila, sin tocar la base.
    const valid = this.validateRows(rows, rejections, warnings);

    // bcrypt es lento a propósito: se calcula antes de abrir la transacción.
    const seedUsers = await Promise.all(
      SEED_USERS.map(async (u) => ({
        username: u.username,
        role: u.role,
        passwordHash: await hash(u.password, BCRYPT_ROUNDS),
      })),
    );

    // 2. Escritura: o se aplica toda la carga o nada.
    const counts = await this.prisma.$transaction(
      async (tx) => {
        // Usuarios: se crean solo si no existen (no se cambia su contraseña).
        const existingUsernames = new Set(
          (
            await tx.user.findMany({
              where: { username: { in: seedUsers.map((u) => u.username) } },
              select: { username: true },
            })
          ).map((u) => u.username),
        );
        const newUsers = seedUsers.filter(
          (u) => !existingUsernames.has(u.username),
        );
        await tx.user.createMany({ data: newUsers });

        // Una subcategoría que ya existe en la base no puede cambiar de categoría.
        const dbSubCategories = new Map(
          (
            await tx.subCategory.findMany({
              where: {
                code: { in: [...new Set(valid.map((r) => r.subCategoryCode))] },
              },
              select: { code: true, categoryCode: true },
            })
          ).map((s) => [s.code, s.categoryCode]),
        );
        const accepted = valid.filter((row) => {
          const owner = dbSubCategories.get(row.subCategoryCode);
          if (owner && owner !== row.categoryCode) {
            rejections.push({
              line: row.line,
              raw: rows.rawByLine.get(row.line) ?? '',
              reason: `La subcategoría ${row.subCategoryCode} ya pertenece a la categoría ${owner}, no a ${row.categoryCode}`,
            });
            return false;
          }
          return true;
        });

        // Categorías, sin nombre: el CSV no lo trae y no se inventa.
        const categoryCodes = [...new Set(accepted.map((r) => r.categoryCode))];
        const createdCategories = await tx.category.createMany({
          data: categoryCodes.map((code) => ({ code })),
          skipDuplicates: true,
        });

        // Subcategorías.
        const subCategories = new Map(
          accepted.map((r) => [r.subCategoryCode, r.categoryCode]),
        );
        const createdSubCategories = await tx.subCategory.createMany({
          data: [...subCategories].map(([code, categoryCode]) => ({
            code,
            categoryCode,
          })),
          skipDuplicates: true,
        });

        // Productos: los que ya existen (por UPC) no se sobrescriben.
        const existingProducts = new Map(
          (
            await tx.product.findMany({
              where: { upcCode: { in: accepted.map((r) => r.upcCode) } },
              select: { id: true, upcCode: true, sourceId: true },
            })
          ).map((p) => [p.upcCode, p]),
        );
        const newProducts = accepted.filter((row) => {
          const existing = existingProducts.get(row.upcCode);
          if (existing && existing.sourceId !== row.sourceId) {
            warnings.push({
              line: row.line,
              reason: `El UPC ${row.upcCode} ya estaba registrado en el producto id ${existing.id}; no se modificó`,
            });
          }
          return !existing;
        });
        const createdProducts = await tx.product.createMany({
          data: newProducts.map((row) => ({
            sourceId: row.sourceId,
            upcDescription: row.upcDescription,
            upcCode: row.upcCode,
            subCategoryCode: row.subCategoryCode,
            dateAdded: row.dateAdded,
            updatedDate: row.updatedDate,
            addedBy: row.addedBy,
            modifiedBy: row.modifiedBy,
          })),
        });

        // Rechazos: la misma fila en la misma línea no se registra dos veces.
        await tx.loadRejection.createMany({
          data: rejections.map((r) => ({
            lineNumber: r.line,
            rawRow: r.raw,
            reason: r.reason,
          })),
          skipDuplicates: true,
        });

        const count = (created: number, total: number): LoadCountDto => ({
          created,
          existing: total - created,
        });
        return {
          users: count(newUsers.length, seedUsers.length),
          categories: count(createdCategories.count, categoryCodes.length),
          subCategories: count(createdSubCategories.count, subCategories.size),
          products: count(createdProducts.count, accepted.length),
        };
      },
      { timeout: 60_000 },
    );

    const byLine = (a: LoadIssueDto, b: LoadIssueDto) => a.line - b.line;
    const summary: LoadSummaryDto = {
      file: basename(path),
      rows: {
        total: rows.records.length + parseErrors.length,
        valid: counts.products.created + counts.products.existing,
        rejected: rejections.length,
      },
      ...counts,
      rejected: rejections
        .map(({ line, reason }) => ({ line, reason }))
        .sort(byLine),
      warnings: warnings.sort(byLine),
    };
    this.logger.log(
      `Carga de ${summary.file}: ${summary.rows.total} filas, ` +
        `${counts.products.created} productos nuevos, ${counts.products.existing} existentes, ` +
        `${summary.rows.rejected} rechazadas, ${warnings.length} advertencias`,
    );
    return summary;
  }

  async findRejections(
    query: LoadRejectionsQueryDto,
  ): Promise<Paginated<LoadRejectionResponseDto>> {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.loadRejection.findMany({
        orderBy: [{ lineNumber: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.loadRejection.count(),
    ]);
    return paginate(
      items.map((r) => ({ ...r, createdAt: toIsoSeconds(r.createdAt) })),
      total,
      query,
    );
  }

  // ---------------------------------------------------------------------------

  private validateRows(
    rows: ParsedRows,
    rejections: Rejection[],
    warnings: LoadIssueDto[],
  ): ValidRow[] {
    const firstLineByRaw = new Map<string, number>();
    const firstLineByUpc = new Map<string, number>();
    const firstLineBySourceId = new Map<number, number>();
    const valid: ValidRow[] = [];

    for (const { record, info } of rows.records) {
      const line = info.lines;
      const raw = rows.rawByLine.get(line) ?? '';
      const reject = (reason: string) => rejections.push({ line, raw, reason });

      const sameRaw = firstLineByRaw.get(raw);
      if (sameRaw !== undefined) {
        reject(`Fila duplicada: idéntica a la línea ${sameRaw}`);
        continue;
      }
      firstLineByRaw.set(raw, line);

      const result = this.validateRow(record, line);
      if ('reason' in result) {
        reject(result.reason);
        continue;
      }
      const { row } = result;

      const sameUpc = firstLineByUpc.get(row.upcCode);
      if (sameUpc !== undefined) {
        reject(
          `UPC duplicado: el código ${row.upcCode} ya aparece en la línea ${sameUpc}`,
        );
        continue;
      }
      firstLineByUpc.set(row.upcCode, line);

      // El Id del CSV no es clave: si se repite en otro producto se carga igual, con aviso.
      const sameId = firstLineBySourceId.get(row.sourceId);
      if (sameId !== undefined) {
        result.warnings.push(
          `El Id ${row.sourceId} se repite (también en la línea ${sameId}) con otro producto`,
        );
      } else {
        firstLineBySourceId.set(row.sourceId, line);
      }

      warnings.push(...result.warnings.map((reason) => ({ line, reason })));
      valid.push(row);
    }
    return valid;
  }

  private validateRow(record: string[], line: number): RowResult {
    if (record.length !== EXPECTED_HEADER.length) {
      return {
        reason: `Tiene ${record.length} columnas y se esperaban ${EXPECTED_HEADER.length} (¿coma sin comillas en la descripción?)`,
      };
    }

    // Normalización: espacios en los extremos y repetidos; códigos en mayúsculas.
    const text = (value: string) => value.trim().replace(/\s+/g, ' ');
    const [id, description, upcRaw, catRaw, subRaw, added, updated, by, modBy] =
      record.map(text);
    const upcCode = upcRaw.replace(/\s+/g, '');
    const categoryCode = catRaw.toUpperCase();
    const subCategoryCode = subRaw.toUpperCase();

    // Campos obligatorios.
    const required: [string, string][] = [
      ['Id', id],
      ['UpcDescription', description],
      ['UpcCode', upcCode],
      ['CategoryCode', categoryCode],
      ['SubCategoryCode', subCategoryCode],
      ['DateAdded', added],
      ['UpdatedDate', updated],
      ['AddedBy', by],
      ['ModifiedBy', modBy],
    ];
    const missing = required.filter(([, v]) => !v).map(([name]) => name);
    if (missing.length) {
      return { reason: `Campos obligatorios vacíos: ${missing.join(', ')}` };
    }

    if (!/^\d+$/.test(id) || Number(id) > 2147483647) {
      return { reason: `Id inválido: "${id}" (debe ser un entero positivo)` };
    }

    const upcError = this.upcError(upcCode);
    if (upcError) return { reason: upcError };

    for (const [name, code] of [
      ['CategoryCode', categoryCode],
      ['SubCategoryCode', subCategoryCode],
    ]) {
      if (!CODE_REGEX.test(code) || code.length > MAX.code) {
        return {
          reason: `${name} inválido: "${code}" (letras, números y guiones; máximo ${MAX.code})`,
        };
      }
    }
    if (!subCategoryCode.startsWith(`${categoryCode}-`)) {
      return {
        reason: `La subcategoría ${subCategoryCode} no pertenece a la categoría ${categoryCode} (debe empezar por "${categoryCode}-")`,
      };
    }

    const dateAdded = this.parseIsoUtc(added);
    if (!dateAdded) {
      return {
        reason: `DateAdded no es una fecha ISO 8601 UTC válida: "${added}"`,
      };
    }
    const updatedDate = this.parseIsoUtc(updated);
    if (!updatedDate) {
      return {
        reason: `UpdatedDate no es una fecha ISO 8601 UTC válida: "${updated}"`,
      };
    }
    if (updatedDate < dateAdded) {
      return {
        reason: `UpdatedDate (${updated}) es anterior a DateAdded (${added})`,
      };
    }

    if (description.length > MAX.description) {
      return {
        reason: `UpcDescription supera los ${MAX.description} caracteres`,
      };
    }
    if (by.length > MAX.user || modBy.length > MAX.user) {
      return {
        reason: `AddedBy/ModifiedBy superan los ${MAX.user} caracteres`,
      };
    }

    const warnings: string[] = [];
    if (upcRaw !== upcCode) {
      warnings.push(`Se quitaron espacios del UPC: "${upcRaw}" → ${upcCode}`);
    }
    if (catRaw !== categoryCode || subRaw !== subCategoryCode) {
      warnings.push(
        `Códigos pasados a mayúsculas: ${catRaw}/${subRaw} → ${categoryCode}/${subCategoryCode}`,
      );
    }
    if (!this.hasValidCheckDigit(upcCode)) {
      warnings.push(
        `El dígito verificador del UPC ${upcCode} no es válido (UPC-A)`,
      );
    }

    return {
      row: {
        line,
        sourceId: Number(id),
        upcDescription: description,
        upcCode,
        categoryCode,
        subCategoryCode,
        dateAdded,
        updatedDate,
        addedBy: by,
        modifiedBy: modBy,
      },
      warnings,
    };
  }

  private upcError(upc: string): string | null {
    if (/^\d{12}$/.test(upc)) return null;
    if (/^\d+(\.\d+)?e[+-]?\d+$/i.test(upc)) {
      return `UPC en notación científica: "${upc}" (se perdieron dígitos)`;
    }
    if (/\D/.test(upc)) {
      return `UPC con caracteres que no son dígitos: "${upc}"`;
    }
    return `UPC con ${upc.length} dígitos: "${upc}" (debe tener 12)`;
  }

  /** UPC-A: 3 × (posiciones impares) + (posiciones pares); el 12.º completa a múltiplo de 10. */
  private hasValidCheckDigit(upc: string): boolean {
    const digits = [...upc].map(Number);
    const sum = digits
      .slice(0, 11)
      .reduce((acc, d, i) => acc + (i % 2 === 0 ? d * 3 : d), 0);
    return (10 - (sum % 10)) % 10 === digits[11];
  }

  /** Solo ISO 8601 en UTC y fechas reales: rechaza 2026-02-30 o 15/03/2026. */
  private parseIsoUtc(value: string): Date | null {
    const match = ISO_UTC_REGEX.exec(value);
    if (!match) return null;
    const [, y, mo, d, h, mi, s] = match.map(Number);
    const date = new Date(value);
    const real =
      date.getUTCFullYear() === y &&
      date.getUTCMonth() + 1 === mo &&
      date.getUTCDate() === d &&
      date.getUTCHours() === h &&
      date.getUTCMinutes() === mi &&
      date.getUTCSeconds() === s;
    return real ? date : null;
  }

  private async readCsv(path: string): Promise<string> {
    try {
      return await readFile(path, 'utf8');
    } catch (error) {
      this.logger.error(`No se pudo leer ${path}`, (error as Error).stack);
      throw new UnprocessableEntityException(
        'No se pudo leer el archivo de carga',
      );
    }
  }

  private parseFile(content: string): {
    rows: ParsedRows;
    parseErrors: Rejection[];
  } {
    const parseErrors: Rejection[] = [];
    // Parser CSV real: respeta comas y comillas escapadas dentro de los campos.
    const parsed = parse(content, {
      bom: true,
      info: true,
      raw: true,
      relax_column_count: true,
      skip_empty_lines: true,
      skip_records_with_error: true,
      on_skip: (error) => {
        parseErrors.push({
          line: typeof error?.lines === 'number' ? error.lines : 0,
          raw: '',
          reason: `Fila CSV mal formada: ${error?.message ?? 'error de formato'}`,
        });
      },
    }) as unknown as CsvRecord[];

    const [header, ...records] = parsed;
    const headerOk =
      header?.record.length === EXPECTED_HEADER.length &&
      header.record.every((col, i) => col.trim() === EXPECTED_HEADER[i]);
    if (!headerOk) {
      throw new UnprocessableEntityException(
        `El encabezado del CSV debe ser: ${EXPECTED_HEADER.join(',')}`,
      );
    }
    const rawByLine = new Map(
      records.map((r) => [r.info.lines, r.raw.replace(/\r?\n$/, '')]),
    );
    return { rows: { records, rawByLine }, parseErrors };
  }
}
