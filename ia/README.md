# Uso de IA en la prueba

## Herramientas

- **Claude** (Anthropic), en modo agente: revisión del paquete recibido, análisis del CSV, plan de trabajo, generación de código por bloques y verificación.

## Cómo se usó

Trabajé por bloques: un prompt por bloque, revisión del resultado, prueba y commit. Los prompts están en `prompts/` y los planes en `planes/`.

1. **Revisión de seguridad del paquete:** se buscaron scripts sospechosos en el zip sin ejecutar nada. No había código malicioso, pero sí requisitos inseguros en el enunciado.
2. **Análisis de requisitos y del CSV:** resumen de la prueba, problemas de datos por línea y riesgos de seguridad con su alternativa (ver `planes/`).
3. **Esqueleto del repositorio:** `client/` con `create-next-app` y `server/` con Nest CLI, conectados al `.env` de la raíz.
4. **Base de datos con Prisma:** modelos, migración y `PrismaService`.
5. **Arquitectura del backend:** una carpeta por recurso (module/controller/service/dto) y DTOs en todos los endpoints.
6. **Carga del CSV:** idempotente, con las filas inválidas guardadas con su motivo.
7. **Autenticación y roles:** JWT HS256 con el secreto solo en el servidor y guards de 401 y 403.
8. **Manejo de estado del Front:** decisión documentada en `planes/manejo-de-estado.md`, con una corrección mía.
9. **Productos y categorías:** revisión contra el enunciado y 17 casos probados.
10. **Front por capas,** con componentes pequeños de una sola responsabilidad.

## Qué acepté, qué modifiqué y qué descarté

| Tema | Decisión | Motivo |
|---|---|---|
| NestJS 12 (último CLI): ESM + Vitest por defecto | **Descartado**: se usa **NestJS 11** (CommonJS + Jest) | La prueba pide Jest (HU-E1) y Node 20/22 LTS; con Nest 12 (solo ESM), Jest necesita Node 24.9+ |
| `@nestjs/observe`, que el CLI 12 instala por defecto | **Descartado** | Telemetría hacia un servicio externo que la prueba no pide |
| Skills, `AGENTS.md`, `@nestjs/mau` y script `deploy` que agrega el CLI 12 | **Descartados** | Instrucciones para agentes y despliegue a un servicio externo, fuera del alcance |
| Fuentes de Google (`next/font/google`) | **Reemplazadas** por fuentes del sistema | Evita depender de la red al compilar |
| `JWT_SECRET` enviado por el Front (`X-Jwt-Secret`, `NEXT_PUBLIC_JWT_SECRET`) | **Descartado** | Permitiría a cualquiera firmar tokens de admin; el secreto vive solo en la API |
| `prisma@latest` apuntaba a una RC de Prisma 8 | **Modificado**: se fija **Prisma 7.10.1** estable (CLI, cliente y `adapter-pg`) | No usar versiones candidatas en la entrega |
| UPC solo con `@unique` | **Ampliado**: `char(12)` + `CHECK (upc_code ~ '^[0-9]{12}$')` agregado a mano en la migración | Prisma no modela `CHECK`; la base garantiza el formato aunque falle la validación de la API |
| `PrismaService` que registraba "Conectado" tras `$connect()` | **Corregido**: hace `SELECT 1` al iniciar | Con driver adapter, `$connect()` no abre conexión; el log mentía y la app arrancaba sin base |
| `@nestjs/jwt@latest` (v12, solo ESM) | **Modificado**: se fija `@nestjs/jwt@11` | La v12 es de Nest 12 y no carga en el proyecto CommonJS |
| `bcrypt` (nativo) | **Reemplazado** por `bcryptjs` | npm bloquea los install scripts nativos; `bcryptjs` es JS puro y compatible |
| ValidationPipe, filtro y guards en `main.ts` | **Modificado**: registrados con `APP_PIPE`/`APP_FILTER`/`APP_GUARD` en `AppModule` | Así también aplican en las pruebas e2e, que no ejecutan `main.ts` |
| Guards por endpoint | **Modificado**: `JwtAuthGuard` global con `@Public()` como excepción | Un endpoint nuevo queda protegido por defecto |
| Nombre de categoría = código (el CSV no trae nombres) | **Descartado**: `Category.name` es opcional y queda nulo | No inventar datos |
| Recortar descripciones o usuarios demasiado largos | **Descartado**: la fila se rechaza con el motivo | Recortar altera el dato sin avisar |
| Descripción vacía: cargar con advertencia (plan inicial) | **Modificado**: se rechaza en la carga del CSV | El prompt de la carga exige los campos obligatorios |
| Vaciar `load_rejection` en cada carga | **Reemplazado** por `UNIQUE (line_number, raw_row)` + `skipDuplicates` | Repetir la carga no duplica rechazos y no se borra ninguno |
| `GET /products/:id/delete` (contrato de la prueba) | **Aceptado** como alias de `DELETE`, solo admin y con `Cache-Control: no-store` | Un GET que borra puede dispararse por precarga o caché. El riesgo es bajo porque exige `Authorization: Bearer` (no cookies); el Front usa `DELETE` |
| Id no numérico → 400 (ValidationPipe) | **Modificado** a 404 con `ParseIdPipe`; el mensaje no repite el valor recibido | Lo pide el contrato: un id que no puede existir es "no encontrado" |
| Todos los mensajes de validación de un campo a la vez | **Modificado**: `stopAtFirstError` y decoradores ordenados para que el primero sea "es obligatorio" | class-validator evalúa de abajo hacia arriba; una lista de 4 errores por campo confunde |
| `upcDescription` obligatoria en la API | **Modificado**: opcional (columna nullable) | El contrato solo exige UPC, categoría y subcategoría. La carga del CSV la sigue exigiendo |
| `POST /load` sin token | **Aceptado** por decisión explícita; también existe `npm run load` | Riesgo acotado: la carga no sobrescribe ni borra datos. `GET /load/rejections` sigue siendo solo admin |

## Correcciones que hice yo a la IA

| Bloque | Qué propuso la IA | Qué le pedí | Por qué |
|---|---|---|---|
| Manejo de estado | Paginación, filtros en la URL, derivar las subcategorías de `GET /categories` y responder 422 | Sin paginación, subcategorías con `GET /categories/:code/subcategories` y 400 en validación | La prueba pide una tabla con todos los productos; HU-E3 exige recargar las subcategorías al cambiar de categoría, y el enunciado pide 400. Al revisarlo se detectó que la API tenía esos mismos desvíos, y se corrigieron en el bloque de productos |
| Manejo de estado | Context + TanStack Query + `useState` (mi propuesta) | Aceptada, con sus 3 precisiones: token fuera de React, estado `loading` por la hidratación y `queryClient.clear()` en logout y 401 | Redux sería sobreingeniería: el único estado global es la sesión |
| Front | — | Componentes pequeños, reutilizables y de una sola responsabilidad (`components/ui/`) | Separar la UI del negocio y de los datos |

## Verificación

- 17 casos probados contra la API: 401, 403, 404, 400, 409, auditoría falsa descartada (`addedBy: "hacker"` se guardó como el usuario real) y carga idempotente (0 productos nuevos en la segunda ejecución).
- Front probado con los usuarios admin y manager.

## Deuda técnica conocida

- El token se guarda en `localStorage` (lo pide la prueba), por lo que es vulnerable a XSS. La alternativa robusta sería una cookie `httpOnly` servida por un proxy en Next; no cabía en el tiempo de la prueba.

## Mi revisión

Revisé cada bloque antes de hacer commit y probé la API con los usuarios admin y manager. Lo que más me ayudó a entender fue separar el estado de la sesión (Context) de los datos del servidor (TanStack Query), y por qué el secreto del JWT no puede viajar desde el Front. Corregí a la IA cuando propuso paginación y cuando las subcategorías no seguían lo que pide HU-E3. Con más tiempo cambiaría el token de localStorage a una cookie httpOnly y agregaría pruebas e2e del Front.

## Contenido

- `prompts/`: prompts utilizados, en orden.
- `planes/`: análisis y planes generados.