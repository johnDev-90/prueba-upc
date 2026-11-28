const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Muestra una fecha ISO de la API en UTC, sin convertirla a la hora local.
 * "2025-11-26T17:03:38Z" → "2025-11-26 17:03:38 UTC"
 */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  const time = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
  return `${day} ${time} UTC`;
}
