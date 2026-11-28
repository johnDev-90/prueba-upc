import {
  BadRequestException,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';

export interface FieldError {
  field: string;
  messages: string[];
}

/** Aplana los errores de class-validator (incluidos los anidados) a { field, messages }. */
export function flattenValidationErrors(
  errors: ValidationError[],
  parent = '',
): FieldError[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own: FieldError[] = error.constraints
      ? [{ field, messages: Object.values(error.constraints) }]
      : [];
    return [...own, ...flattenValidationErrors(error.children ?? [], field)];
  });
}

/**
 * ValidationPipe global:
 * - whitelist: descarta propiedades que no estén en el DTO.
 * - transform: convierte el payload en instancia del DTO (y tipa params/query).
 * Los mensajes vienen en español desde cada decorador de los DTOs.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    // Un mensaje por campo: el primero que falla (p. ej. "es obligatorio").
    stopAtFirstError: true,
    validationError: { target: false, value: false },
    exceptionFactory: (errors) =>
      new BadRequestException({
        message: 'Los datos enviados no son válidos',
        errors: flattenValidationErrors(errors),
      }),
  });
}
