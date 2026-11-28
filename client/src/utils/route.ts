/** Lee el :id de la ruta. Devuelve null si falta o no es un entero positivo. */
export function parseRouteId(value: string | string[] | undefined): number | null {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return id > 0 ? id : null;
}
