# Prueba Técnica – Catálogo de Productos UPC

Aplicación full-stack para administrar un catálogo de productos identificados por código UPC.

| Carpeta | Contenido | Puerto |
|---|---|---|
| `client/` | Next.js (Pages Router) + TypeScript estricto + TanStack Query + Tailwind | 3001 |
| `server/` | NestJS + Prisma + PostgreSQL, pruebas con Jest | 3000 |
| `data/` | `productos.csv`, fuente de la carga inicial | — |
| `ia/` | Uso de IA: prompts, planes y decisiones | — |
| `docker-compose.yml` | PostgreSQL 16 (+ Adminer opcional) | 5432 / 8080 |

**Requisitos:** Node.js 20 o 22 LTS y Docker. Hay un solo `.env` en la raíz, que leen los dos proyectos. Solo contiene valores de desarrollo.

## Cómo levantarlo

```bash
# 1. Base de datos
docker compose up -d db
docker compose ps                 # "db" debe aparecer como (healthy)

# 2. API (http://localhost:3000)
cd server
npm install                       # también genera el cliente de Prisma
npm run db:deploy                 # aplica las migraciones
npm run load                      # carga data/productos.csv y crea los usuarios
npm run start:dev

# 3. Front (http://localhost:3001), en otra terminal
cd client
npm install
npm run dev
```

> **Si el puerto 5432 está ocupado** (por ejemplo, por un PostgreSQL local), usa otro puerto sin editar `.env`:
> `POSTGRES_PORT=5433 docker compose up -d db` y luego, en `server/`,
> `export DATABASE_URL=postgresql://prueba:prueba123@localhost:5433/productos_upc`.

La carga es idempotente: se puede repetir con `npm run load` o `POST /load` sin duplicar ni sobrescribir datos. Las filas inválidas o duplicadas quedan en la tabla `load_rejection` con su línea y su motivo.

**Pruebas:** en `server/`, `npm test` (carga del CSV) y `npm run test:e2e` (contratos de la API, sin base de datos).

## Credenciales de prueba

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin@prueba.local` | `Admin123!` | admin: lee y escribe |
| `manager@prueba.local` | `Manager123!` | manager: solo lectura |

```bash
curl -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}'
# → { "accessToken": "eyJ...", "tokenType": "Bearer", "expiresIn": "1h", "user": { ... } }

curl http://localhost:3000/products -H 'Authorization: Bearer <accessToken>'
```

## Endpoints

| Método y ruta | Acceso | Respuestas |
|---|---|---|
| `GET /health` | público | 200, 503 si la base no responde |
| `POST /auth/login` | público | 200 con token, 400, 401 |
| `GET /auth/me` | autenticado | 200 |
| `GET /products` | admin, manager | 200: todos los productos, sin paginar |
| `GET /products/:id` | admin, manager | 200, 404 (también si el id no es numérico) |
| `POST /products` | admin | 201, 400, 403, 409 si el UPC ya existe |
| `PUT /products/:id` | admin | 200, 400, 403, 404, 409 |
| `PATCH /products/:id` | admin | 200, 400, 403, 404, 409 |
| `DELETE /products/:id` | admin | 204, 403, 404 |
| `GET /products/:id/delete` | admin | 204: alias de `DELETE`, por el contrato de la prueba |
| `GET /categories` | admin, manager | 200 |
| `GET /categories/:code/subcategories` | admin, manager | 200, 404 |
| `POST /load` | público | 200 con resumen de la carga |
| `GET /load/rejections` | admin | 200, paginado (`page`, `pageSize`) |

- **Body de producto:** `upcCode` (12 dígitos, texto), `categoryCode` y `subCategoryCode` son obligatorios; `upcDescription` es opcional.
- **Errores:** todos con la forma `{ statusCode, error, message, errors?: [{ field, messages }], errorId? }`. Los mensajes están en español.
- **Fechas:** en UTC, con el formato `YYYY-MM-DDTHH:mm:ssZ`.

## Supuestos y decisiones

| El enunciado pide | Qué hice | Por qué |
|---|---|---|
| Que el Front envíe `JWT_SECRET` para firmar o validar tokens | El secreto vive solo en la API | Con el secreto en el navegador, cualquiera podría firmar un token de admin |
| `GET /auth/login?username=&password=` | `POST /auth/login` con body JSON | En la URL, las credenciales quedan en logs, historial y proxies |
| Un token que no expira | Expira en 1 h (`JWT_EXPIRES_IN`), firmado con HS256 y sin aceptar otros algoritmos | Limita el daño si el token se filtra |
| Contraseñas legibles en la base | Hash bcrypt | No exponer las contraseñas si se filtra la base |
| Que el login indique si falló el usuario o la contraseña | Un mensaje genérico y el mismo tiempo de respuesta en ambos casos | Evita descubrir qué usuarios existen |
| El token en el body en POST, PUT y DELETE | Siempre en `Authorization: Bearer` | Un solo mecanismo para todas las peticiones |
| `GET /products/:id/delete` | Se mantiene como alias, solo admin y con `Cache-Control: no-store`; el Front usa `DELETE` | Un GET que borra puede dispararse por precarga o caché |
| CORS abierto | Solo el origen `CORS_ORIGIN` | Reduce la superficie de ataque |
| `/load` sin token | Se mantiene, y además está `npm run load` | Riesgo acotado: la carga no borra ni sobrescribe datos |
| Errores con el detalle técnico | Mensaje genérico con `errorId`; el detalle va al log | No exponer la estructura interna |
| Que el Front envíe las fechas y el usuario de auditoría | Los asigna el servidor con el usuario del token y la hora UTC; si llegan en el body, se descartan | La auditoría no puede depender del cliente |
| Que el Front descargue todo para validar que el UPC sea único | Restricción `UNIQUE` en la base y 409 | Es la única validación que no falla con dos peticiones simultáneas |
| Guardar el UPC como número | `char(12)` con `CHECK` de 12 dígitos | Un número pierde los ceros a la izquierda (`010433218194`) |
| Cargar el CSV tal cual | Validación fila por fila; las filas rechazadas quedan en `load_rejection` con su motivo | El archivo tiene duplicados, UPC inválidos, fechas imposibles y columnas de más (detalle en `ia/planes/`) |

**Supuestos:**
- **Roles:** el manager solo lee y el admin además escribe.
- **Categorías sin nombre:** el CSV no trae nombres, así que `Category.name` queda vacío en lugar de inventarlo.
- **Fechas inválidas:** se rechazan las filas con fechas que no sean ISO 8601 UTC o con `UpdatedDate` anterior a `DateAdded`.
- **Descripción:** al cargar el CSV es obligatoria; en la API es opcional.
- **Tabla sin paginar:** se muestra el catálogo completo y la búsqueda se hace en el navegador.

**Deuda técnica:** el token se guarda en `localStorage`, así que un ataque XSS podría leerlo. La alternativa es una cookie `httpOnly` servida por un proxy en Next (patrón BFF); el análisis está en `ia/planes/manejo-de-estado.md`.
