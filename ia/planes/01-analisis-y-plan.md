# Análisis inicial y plan de trabajo

## Problemas de datos en `data/productos.csv`

Números de línea del archivo (la línea 1 es el encabezado).

| Línea | Id | Problema | Tratamiento |
|---|---|---|---|
| 3 y 17 | 2 | Fila idéntica repetida | Omitir la segunda |
| 10 y 11 | 9 / 101 | Mismo UPC `731135748917` en productos distintos | Rechazar la 11 por conflicto |
| 59 y 96 | 50 | Id repetido en productos distintos | Cargar ambas; el Id del CSV no es clave primaria |
| 24 | 102 | UPC con cero inicial `010433218194` | Cargar; el UPC se guarda como texto |
| 32 | 103 | UPC de 11 dígitos (el de la línea 24 sin el cero) | Rechazar |
| 39 | 104 | UPC en notación científica `4.24E+11` | Rechazar |
| 45 | 105 | UPC con letra O `32871O122691` | Rechazar (no corregir automáticamente) |
| 49 | 106 | Dígito verificador UPC-A incorrecto | Advertir |
| 54 | 107 | UPC con espacios | Quitar espacios y cargar |
| 62 | 108 | Códigos en minúsculas `lac` / `lac-yog` | Pasar a mayúsculas |
| 67, 72 | 109, 110 | Comas y comillas escapadas | Válido; usar un parser CSV real |
| 76 | 111 | Descripción vacía | Cargar con advertencia |
| 81 | 112 | `BEB` + `LAC-LEC`: la subcategoría no pertenece | Rechazar |
| 86 | 113 | Categoría vacía | Rechazar |
| 91 | 114 | Subcategoría vacía | Rechazar |
| 101 | 115 | Fecha inexistente `2026-02-30` | Rechazar |
| 106 | 116 | Fecha `15/03/2026 10:00` (no ISO 8601) | Rechazar |
| 111 | 117 | `UpdatedDate` anterior a `DateAdded` | Rechazar o advertir |
| 116 | 118 | Coma sin comillas: 10 columnas | Rechazar |

Las filas rechazadas se registran con su línea y motivo, para que ningún registro se pierda en silencio.

## Requisitos del enunciado reemplazados por alternativas seguras

| Enunciado | Alternativa |
|---|---|
| El Front envía `JWT_SECRET` (`X-Jwt-Secret`) | El secreto vive solo en la API |
| `GET /auth/login?username&password` | `POST /auth/login` con JSON |
| El token no expira | `JWT_EXPIRES_IN=1h` |
| Contraseñas legibles en la base | Hash bcrypt |
| Login dice si falla el usuario o la contraseña | Mensaje genérico |
| Token en el body en POST/PUT/DELETE | Siempre `Authorization: Bearer` |
| `GET /products/:id/delete` | `DELETE /products/:id` |
| CORS abierto | Solo `CORS_ORIGIN` |
| `/load` sin token | Script de línea de comandos |
| Errores con detalle técnico | Mensaje genérico; el detalle en logs |
| El Front envía fechas y usuario de auditoría | Los pone el servidor |
| El Front descarga todo para validar el UPC | `UNIQUE` en la base + 409 |
| UPC como número | `char(12)` con `CHECK` |

## Plan de trabajo (~2.5 h)

| Bloque | Min | Commit |
|---|---|---|
| 1. Esqueleto | 10 | `chore: inicializar monorepo con NestJS, Next.js y docker-compose` |
| 2. Modelo y migraciones | 20 | `feat(db): crear modelo de catálogo, usuarios y errores de carga con migraciones` |
| 3. Carga del CSV | 25 | `feat(load): carga idempotente del CSV con validación y reporte de rechazos` |
| 4. Autenticación | 20 | `feat(auth): login JWT HS256 con expiración y guard de roles` |
| 5. CRUD de productos | 25 | `feat(products): CRUD de productos y consulta de categorías con validaciones` |
| 6. Front | 30 | `feat(front): login, listado, detalle y formulario de productos por rol` |
| 7. Pruebas | 10 | `test: pruebas de reglas de productos, autenticación y roles` |
| 8. Documentación | 10 | `docs: README con instrucciones, decisiones de seguridad y documentación de IA` |
