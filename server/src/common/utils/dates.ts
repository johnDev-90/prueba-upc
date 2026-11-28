/** Fecha en formato YYYY-MM-DDTHH:mm:ssZ (UTC, sin milisegundos). */
export function toIsoSeconds(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** Hora actual en UTC truncada al segundo, para que lo guardado coincida con lo que se muestra. */
export function nowUtcSeconds(): Date {
  return new Date(Math.floor(Date.now() / 1000) * 1000);
}
