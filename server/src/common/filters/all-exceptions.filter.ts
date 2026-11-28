import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from '../../generated/prisma/client';
import type { FieldError } from '../validation/validation.pipe';

/** Cuerpo de error uniforme que devuelve toda la API. */
export interface ErrorResponseBody {
  statusCode: number;
  error: string;
  message: string;
  errors?: FieldError[];
  path: string;
  timestamp: string;
}

const STATUS_LABELS: Record<number, string> = {
  400: 'Solicitud inválida',
  401: 'No autenticado',
  403: 'Prohibido',
  404: 'No encontrado',
  409: 'Conflicto',
  413: 'Contenido demasiado grande',
  422: 'Entidad no procesable',
  429: 'Demasiadas solicitudes',
  500: 'Error interno del servidor',
  503: 'Servicio no disponible',
};

// Mensajes por defecto de Nest/Express (en inglés) que se reemplazan.
const DEFAULT_MESSAGES: Record<number, string> = {
  400: 'Solicitud inválida',
  401: 'No autenticado',
  403: 'No tiene permisos para esta acción',
  404: 'Recurso no encontrado',
  500: 'Ocurrió un error inesperado',
};

const ENGLISH_DEFAULTS = new Set([
  'Bad Request',
  'Unauthorized',
  'Forbidden',
  'Forbidden resource',
  'Not Found',
  'Conflict',
  'Internal Server Error',
  'Service Unavailable',
]);

/**
 * Filtro global de errores:
 * - HttpException: conserva el código y el mensaje (en español) del servicio.
 * - Errores conocidos de Prisma: se traducen a 409/404/400.
 * - Cualquier otro error: 500 con mensaje genérico; el detalle solo va al log.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const { statusCode, message, errors } = this.resolve(exception);

    if (statusCode >= 500) {
      this.logger.error(
        `${request.method} ${request.url} -> ${statusCode}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ErrorResponseBody = {
      statusCode,
      error: STATUS_LABELS[statusCode] ?? 'Error',
      message,
      ...(errors?.length ? { errors } : {}),
      path: request.url,
      timestamp: new Date().toISOString(),
    };
    response.status(statusCode).json(body);
  }

  private resolve(exception: unknown): {
    statusCode: number;
    message: string;
    errors?: FieldError[];
  } {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      return { statusCode, ...this.fromHttpResponse(exception, statusCode) };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          return {
            statusCode: HttpStatus.CONFLICT,
            message: 'Ya existe un registro con ese valor único',
          };
        case 'P2025':
          return {
            statusCode: HttpStatus.NOT_FOUND,
            message: 'Registro no encontrado',
          };
        case 'P2003':
          return {
            statusCode: HttpStatus.BAD_REQUEST,
            message: 'La referencia a otro registro no es válida',
          };
      }
    }

    // Errores de body-parser (JSON mal formado, cuerpo demasiado grande).
    if (this.isBodyParserError(exception)) {
      return exception.type === 'entity.parse.failed'
        ? {
            statusCode: HttpStatus.BAD_REQUEST,
            message: 'El cuerpo no es un JSON válido',
          }
        : { statusCode: exception.status, message: 'Solicitud inválida' };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: DEFAULT_MESSAGES[500],
    };
  }

  private fromHttpResponse(
    exception: HttpException,
    statusCode: number,
  ): { message: string; errors?: FieldError[] } {
    const res = exception.getResponse();
    const raw =
      typeof res === 'string'
        ? res
        : (res as { message?: unknown; errors?: FieldError[] }).message;
    const errors =
      typeof res === 'object'
        ? (res as { errors?: FieldError[] }).errors
        : undefined;

    let message = Array.isArray(raw)
      ? raw.map(String).join('; ')
      : typeof raw === 'string'
        ? raw
        : '';
    // Respuestas por defecto en inglés ("Cannot GET /x", "Not Found", ...).
    if (
      !message ||
      ENGLISH_DEFAULTS.has(message) ||
      /^Cannot [A-Z]+ \//.test(message)
    ) {
      message = DEFAULT_MESSAGES[statusCode] ?? STATUS_LABELS[statusCode] ?? '';
    }
    return { message, errors };
  }

  private isBodyParserError(
    exception: unknown,
  ): exception is { status: number; type: string } {
    if (typeof exception !== 'object' || exception === null) return false;
    const { status, type } = exception as { status?: unknown; type?: unknown };
    return (
      typeof status === 'number' &&
      status >= 400 &&
      status < 500 &&
      typeof type === 'string'
    );
  }
}
