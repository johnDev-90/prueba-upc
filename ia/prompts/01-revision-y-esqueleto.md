# Prompts utilizados

## 1. Revisión del paquete

> Revisa este zip file y busca scripts sospechosos.

## 2. Análisis y plan

> 1. Resume qué pide la prueba: historias obligatorias, extras, entregables y criterios de evaluación.
> 2. Analiza `data/productos.csv` fila por fila y lista los problemas de datos con su número de línea (duplicados, UPC inválidos, fechas inválidas, columnas de más, etc.).
> 3. Señala qué requisitos del enunciado son riesgos de seguridad o de integridad y propone una alternativa para cada uno.
> 4. Dame un plan de trabajo por bloques para unas 2.5 horas, con un mensaje de commit (Conventional Commits) por bloque.

## 3. Esqueleto del repositorio

> Crea la estructura del repositorio:
>
> * `client/`: frontend con Next.js y TypeScript estricto.
> * `server/`: backend con NestJS y TypeScript.
> * En la raíz: el `docker-compose.yml` entregado, `.env` (lo pide la prueba, solo con valores de desarrollo), `.env.example`, `data/productos.csv`, `ia/` (con `README.md`, `prompts/` y `planes/`), `README.md` y `.gitignore`.
>
> La API usa el puerto 3000 y el Front el 3001. Un solo `.env` en la raíz que lean ambos proyectos. Solo el esqueleto, sin lógica todavía.

> instala tailwind css para estilos

## 4. Modelo de datos con Prisma

> En server/ instala y configura Prisma ORM con PostgreSQL. Lo elijo por sus migraciones versionadas, el cliente tipado y la facilidad para cambiar de motor de base de datos.
>
> Modelos:
>
> * Category (code PK, name)
> * SubCategory (code PK, categoryCode FK)
> * Product (id autoincremental, sourceId del CSV, upcDescription, upcCode, subCategoryCode FK, dateAdded, updatedDate, addedBy, modifiedBy)
> * User (username único, passwordHash, role admin|manager)
> * LoadRejection (número de línea, fila original, motivo)
>
> Reglas:
>
> * upcCode es texto de 12 dígitos y único. No numérico, porque se perderían los ceros a la izquierda.
> * El producto se relaciona solo con la SubCategoría; la Categoría se obtiene a través de ella.
>
> Genera la migración inicial y un PrismaService inyectable en un módulo prisma/.

## 5. Estructura por recursos

> Organiza server/src con una carpeta por recurso: auth, products, categories, load y health. Cada una tiene su *.module.ts, *.controller.ts, *.service.ts y una carpeta dto/.
>
> * El controller solo recibe la petición y delega.
> * Toda la lógica de negocio va en el service.
> * Lo transversal va en common/: guards, decoradores y filtro global de errores.
>
> Usa DTOs con class-validator en todos los endpoints, incluidos params y query, con un ValidationPipe global (whitelist: true, transform: true). Mensajes de validación en español.

## 6. Carga del CSV

> Implementa el recurso load: un comando npm run load y el endpoint POST /load sin token.
>
> * Lee el CSV con un parser real (csv-parse), no con split(',').
> * Normaliza espacios y mayúsculas sin inventar datos.
> * Valida: UPC de 12 dígitos, campos obligatorios, fechas ISO 8601 UTC reales, UpdatedDate ≥ DateAdded, columnas correctas y que la subcategoría pertenezca a la categoría (prefijo LAC-LEC → LAC).
> * Inserta categorías, subcategorías y productos sin duplicar si se ejecuta varias veces (llave natural: UPC; no sobrescribir productos existentes).
> * Las filas inválidas o duplicadas se guardan en LoadRejection con su motivo, para no perder ningún registro.
> * Crea los usuarios admin@prueba.local / Admin123! (admin) y manager@prueba.local / Manager123! (manager) con la contraseña hasheada con bcrypt.
> * Todo en una transacción. Devuelve un resumen: filas, categorías, subcategorías, productos nuevos y existentes, rechazados con motivo y advertencias.

## 7. Manejo de estado del Front

> Antes de construir el Front, analicemos el manejo de estado de esta app. Clasifica el estado en tres tipos:
>
> * estado global de cliente (sesión: token, usuario y rol);
> * estado del servidor (productos, categorías, subcategorías);
> * estado local de UI (formularios, filtros, confirmaciones).
>
> Para cada uno compara opciones (React Context, Redux Toolkit, Zustand, TanStack Query, SWR, useState) según la complejidad real de esta app, el tamaño del bundle y la curva de aprendizaje.
>
> Mi propuesta:
>
> * Context para la sesión, persistida en localStorage;
> * TanStack Query para los datos del servidor, con invalidateQueries después de crear, editar o eliminar;
> * useState para el estado local.
>
> Descarto Redux porque solo hay un dato global y agregaría boilerplate sin beneficio. Valida o cuestiona esta decisión y documenta la conclusión en ia/planes/manejo-de-estado.md. No generes código todavía.

> Acepto la validación y las tres precisiones sobre la sesión (módulo de token fuera de React, estado loading por hidratación y queryClient.clear() en logout y 401), y también que el riesgo de XSS quede documentado como deuda técnica.
>
> Pero no me parecen tres puntos, corrígelos:
>
> * Sin paginación ni filtros en la URL. La prueba pide una tabla con todos los productos del catálogo. Paginar y sincronizar la URL agrega complejidad que no aporta a los requisitos y no cabe en el tiempo. El filtro de búsqueda, si lo hay, queda en useState. Claves: ['products'] y ['products', id].
> * Las subcategorías no se derivan de ['categories']. Se piden a GET /categories/:code/subcategories con la clave ['subcategories', categoryCode] y enabled: !!categoryCode. Así se cumple HU-E3: al cambiar la Categoría se recargan las SubCategorías y se limpia la selección.
> * Los errores de validación son 400, no 422, como pide el enunciado.
>
> Actualiza ia/planes/manejo-de-estado.md con estos cambios y agrega una sección "Qué se descartó y por qué". No generes código todavía.

## 8. Ajustes de products y categories

> Sí, haz esos tres ajustes en la API. Y de paso revisa que products y categories cumplan todo esto; corrige lo que falte:
>
> * Endpoints: GET /products (todos, sin paginar), GET /products/:id, POST /products, PUT y PATCH /products/:id, DELETE /products/:id, y GET /products/:id/delete (contrato de la prueba).
> * Solo el admin puede escribir (403 para el manager).
> * Obligatorios: upcCode (12 dígitos), categoryCode y subCategoryCode.
> * Respuestas: 400 en validación, 400 si la subcategoría no existe o no pertenece a la categoría, 409 si el UPC existe y 404 si el id no existe (también si no es numérico).
> * La auditoría (dateAdded, addedBy, updatedDate, modifiedBy) la asigna el servidor con el usuario del token y la hora UTC; si el cliente la envía, se descarta.
> * Fechas en formato YYYY-MM-DDTHH:mm:ssZ.
> * categories (solo lectura): GET /categories y GET /categories/:code/subcategories.
> * Filtro global de errores: los errores inesperados devuelven 500 con un mensaje genérico y un errorId, y el detalle completo va al log.
>
> Al terminar, dime qué cambiaste y cómo probarlo con curl.

## 9. Front

> En client/ construye el Front con Next.js, TypeScript estricto y la decisión de ia/planes/manejo-de-estado.md.
>
> Estructura: pages/ (/login, /products, /products/new, /products/[id], /products/[id]/edit); components/ (Layout con logout, ProductTable, ProductForm, RequireAuth, AdminOnly); lib/ (cliente HTTP único con Bearer y redirección al login con 401, SessionProvider con Context y hooks de TanStack Query); utils/ (fechas y validaciones); types/ (un archivo por entidad).
>
> Funcionalidad obligatoria: login con token en localStorage y logout; tabla con UpcDescription, UpcCode, Categoría, SubCategoría, fecha de alta y de modificación; detalle; formulario con validación (obligatorios, 12 dígitos) y selects dependientes Categoría → SubCategoría que limpian la selección; error 409 en el campo UPC; confirmación al eliminar; el manager no ve crear, editar ni eliminar.
>
> Estilos simples y limpios, sin librerías de UI. Prioriza que funcione: tengo 35 minutos. Al terminar, dime cómo levantarlo y verifica que npm run build compile.

> Componentes pequeños, reutilizables y con una sola responsabilidad: por ejemplo Button, Input, Select, FormField (label + campo + error), ConfirmDialog, ErrorMessage y Spinner en components/ui/. Los componentes de producto (ProductTable, ProductForm, ProductDetail) se arman con ellos. Nada de lógica de API dentro de los componentes: solo usan los hooks de lib/.

## 6b. Autenticación y roles

> Implementa auth:
>
> * GET /auth/login?username=&password= (contrato de la prueba) y también POST /auth/login con body, que es el que usará el Front. Ambos devuelven { accessToken }.
> * JWT HS256 con el rol en el payload, firmado solo con el JWT_SECRET del servidor. Ignora el header X-Jwt-Secret: si el cliente elige el secreto, cualquiera puede falsificar tokens.
> * Expiración configurable con JWT_EXPIRES_IN.
> * Credenciales incorrectas: 401 con un mensaje genérico, sin revelar si el usuario existe.
> * Guards globales: JwtAuthGuard (401 sin token o con token inválido; @Public() para login, load y health) y RolesGuard con @Roles('admin') (403).
> * El token se acepta en Authorization: Bearer y, por compatibilidad con el enunciado, también en el campo token del body de POST/PUT/DELETE.
> * CORS abierto.

## 10. README

> Escribe el README.md de la raíz con: pasos para levantar la BD (docker compose), el server (instalar, migrar, cargar el CSV y levantar) y el client; credenciales de prueba y un ejemplo de login con curl; una tabla de endpoints; y una sección "Supuestos y decisiones" con la tabla "El enunciado pide / Qué hice / Por qué". Sé conciso.

## 11. Corrección de fechas

> Las fechas en la tabla y en el detalle se muestran en hora local (por ejemplo, "26/11/25, 9:03"). La prueba pide UTC. Cambia el formateador de utils/ para que muestre la fecha en UTC sin convertirla a la hora local, con el formato 2025-11-26 17:03:38 UTC (a partir del ISO 2025-11-26T17:03:38Z que devuelve la API). Úsalo en la tabla y en el detalle. No cambies nada más.