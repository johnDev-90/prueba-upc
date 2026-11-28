// Configuración pública del Front (se lee del .env de la raíz).
// Nunca pongas secretos en variables NEXT_PUBLIC_*: terminan en el bundle del navegador.
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";
