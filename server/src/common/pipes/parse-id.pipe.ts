import { NotFoundException, PipeTransform } from '@nestjs/common';

const MAX_INT = 2_147_483_647; // INTEGER de PostgreSQL

/**
 * Convierte el :id de la ruta a número.
 * Un id no numérico o fuera de rango no puede existir, así que responde 404 (no 400).
 * Uso: @Param('id', new ParseIdPipe('El producto')) id: number
 *
 * Recibe string o number: el ValidationPipe global (transform: true) corre antes
 * y ya convierte el parámetro a Number ('abc' llega como NaN).
 */
export class ParseIdPipe implements PipeTransform<unknown, number> {
  constructor(private readonly resource = 'El recurso') {}

  transform(value: unknown): number {
    const id =
      typeof value === 'number'
        ? value
        : typeof value === 'string' && /^\d+$/.test(value)
          ? Number(value)
          : NaN;
    if (!Number.isInteger(id) || id < 1 || id > MAX_INT) {
      // No se repite el valor recibido en el mensaje.
      throw new NotFoundException(`${this.resource} no existe`);
    }
    return id;
  }
}
