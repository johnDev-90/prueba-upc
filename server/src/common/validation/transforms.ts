import { Transform } from 'class-transformer';

/** Quita espacios al inicio y al final si el valor es texto. */
export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

/** Quita espacios y pasa a mayúsculas (códigos de categoría y subcategoría). */
export const TrimUpper = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  );

/** Formato de código de categoría/subcategoría: BEB, BEB-ENE. */
export const CATEGORY_CODE_REGEX = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;
