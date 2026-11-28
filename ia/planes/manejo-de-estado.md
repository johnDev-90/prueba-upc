# Manejo de estado del Front

Análisis previo a construir `client/` (Next.js 16, App Router, React 19). Todavía no hay código: aquí se decide qué herramienta usar para cada tipo de estado y por qué.

## Contexto que condiciona la decisión

- **Tamaño real de la app:** login, listado paginado de productos con filtros, detalle, formulario de alta y edición, y eliminación con confirmación. Hay dos roles: admin escribe y manager solo lee.
- **API:** está en otro origen (`:3000`) y autentica con `Authorization: Bearer`. El token dura 1 h y no hay refresh token.
- **Datos que ofrece la API:**
  - `GET /products`: paginado, con `search`, `categoryCode` y `subCategoryCode`.
  - `GET /products/:id`.
  - `GET /categories`: ya trae las subcategorías de cada categoría.
  - `POST /products`, `PUT /products/:id` y `DELETE /products/:id`.
- **Errores de la API:** todos con la forma `{ statusCode, message, errors?: [{ field, messages }] }`. El 409 significa UPC duplicado y el 422, subcategoría inexistente.
- **Consecuencia de guardar el token en `localStorage`:** el servidor de Next no puede leerlo. Todas las llamadas a la API se hacen desde el navegador, en Client Components, y los Server Components no pueden pedir datos autenticados.

## 1. Estado global de cliente: sesión

Datos: `accessToken`, `user` (`id`, `username`, `role`) y si la sesión ya se leyó del almacenamiento.

| Opción | Encaje con esta app | Bundle (aprox., min+gzip) | Curva de aprendizaje |
|---|---|---|---|
| **React Context + `useState`** | Suficiente: es un solo objeto que cambia dos veces por sesión (login y logout), así que los re-renders no importan | 0 KB | Nula |
| Zustand (+ `persist`) | También encaja. Su ventaja real es que el token se puede leer **fuera de React**, por ejemplo en el cliente HTTP, y `persist` resuelve la lectura de `localStorage` | ~1 KB | Baja |
| Redux Toolkit | Sobra: store, slices y Provider para un solo dato | ~13–15 KB (RTK + react-redux) | Media |
| `useState` en el layout | No alcanza: habría que pasar la sesión por props a toda la app | 0 KB | Nula |

**Veredicto: Context, validado.** Zustand sería igual de válido, pero no compensa agregar una dependencia por un solo dato.

Ajustes que la propuesta necesita:

1. **El token debe llegar al cliente HTTP sin depender de React.** El `fetch` que agrega `Authorization` y reacciona a un 401 no es un componente. Basta con un módulo `lib/session-storage.ts` (`get`, `set`, `clear` sobre `localStorage`) que usen tanto el Provider como el cliente HTTP. Así se evita que el Provider le inyecte el token al cliente en cada render.
2. **Hidratación sin parpadeo ni redirecciones falsas.** En el servidor no existe `localStorage`, así que el primer render siempre ocurre "sin sesión".
   - El Provider expone `status: 'loading' | 'authenticated' | 'anonymous'` y lee el almacenamiento después del primer render, con `useSyncExternalStore` o `useEffect`.
   - Las rutas protegidas redirigen a `/login` solo cuando el estado es `anonymous`, nunca durante `loading`.
3. **Expiración y logout.** Ante un 401 de la API, o si `exp` del JWT ya pasó al cargar la página:
   - se borra la sesión y se redirige a `/login`;
   - se ejecuta `queryClient.clear()`, para que el siguiente usuario no vea en caché los datos del anterior.
4. **El rol en el Front es solo para la UI.** Sirve para ocultar botones a manager. Alguien puede editar `localStorage`, pero no gana nada: la API valida el rol en cada petición (`RolesGuard`). El rol se toma de `user` en la respuesta del login, no se decodifica del JWT a mano.
5. **Riesgo aceptado de `localStorage`.** Cualquier script que logre ejecutarse en la página (XSS) puede leer el token.
   - La alternativa robusta es una cookie `httpOnly` emitida por una ruta de Next que haga de proxy (patrón BFF). Pero cambia el diseño de la API: hay que manejar cookies, CSRF y CORS con credenciales, y no cabe en el tiempo de la prueba.
   - Mitigaciones que sí aplican: expiración de 1 h, React escapa todo el contenido, no se usa `dangerouslySetInnerHTML`, y se puede agregar una Content Security Policy en `next.config.ts`.
   - Se documenta como deuda técnica, no se oculta.

## 2. Estado del servidor: productos, categorías y subcategorías

| Opción | Encaje con esta app | Bundle (aprox.) | Curva de aprendizaje |
|---|---|---|---|
| **TanStack Query v5** | Muy bueno: caché por clave, `useMutation` con estados de carga y error, `invalidateQueries` por prefijo y `placeholderData` para paginar sin parpadeo | ~13 KB | Media-baja |
| SWR | Bueno para lecturas y más liviano. Sus mutaciones (`mutate`, `useSWRMutation`) son más manuales y la invalidación por prefijo de clave requiere un filtro propio | ~5 KB | Baja |
| RTK Query | Potente, pero arrastra Redux Toolkit, que ya se descartó | ~13 KB + RTK | Media |
| `useEffect` + `useState` | Hay que resolver a mano la carga, los errores, las condiciones de carrera al cambiar filtros, la caché y el refresco tras mutar. Es la fuente típica de bugs | 0 KB | Baja al inicio, cara después |

**Veredicto: TanStack Query, validado.** La app tiene tres mutaciones que deben refrescar listados paginados y filtrados, y ese es justo el caso para el que existe. SWR ahorra unos 8 KB, pero obligaría a escribir a mano la invalidación por prefijo.

Diseño de claves y políticas:

| Query key | Endpoint | Política |
|---|---|---|
| `['categories']` | `GET /categories` | `staleTime` largo (~10 min): casi no cambian. **Las subcategorías se derivan de esta misma query**, sin una query aparte, porque la API ya las anida |
| `['products', 'list', filtros]` | `GET /products?…` | `placeholderData: keepPreviousData`, para que el listado no se vacíe al cambiar de página o filtro |
| `['products', 'detail', id]` | `GET /products/:id` | Valores por defecto |

Después de mutar:

- **Crear:** `invalidateQueries({ queryKey: ['products', 'list'] })`.
- **Editar:** `setQueryData(['products', 'detail', id], respuesta)` con lo que devuelve el `PUT`, más invalidar `['products', 'list']`.
- **Eliminar:** `removeQueries(['products', 'detail', id])` e invalidar `['products', 'list']`.

Se descartan las actualizaciones optimistas: la API puede rechazar con 409 o 422, y revertir agrega complejidad sin beneficio visible en una app de este tamaño.

Otros puntos:

- `retry: false` para 4xx. No tiene sentido reintentar un 401, 403, 404 o 409. Se reintenta una vez ante errores de red o 5xx.
- `QueryClientProvider` va en un Client Component (`app/providers.tsx`), con el `QueryClient` creado en `useState`, para que no se comparta entre peticiones.
- **Precaución de bundle:** las DevTools de TanStack solo deben cargarse en desarrollo.

## 3. Estado local de UI

| Estado | Propuesta original | Conclusión |
|---|---|---|
| Formulario de producto (3 campos: descripción, UPC, subcategoría) | `useState` | **Validado.** No hace falta `react-hook-form`. Los errores de la API se muestran junto a cada campo usando `errors[].field`, y el 409 de UPC duplicado va en el campo `upcCode`. La validación del navegador es solo ayuda: la regla final la pone la API |
| Selección de categoría → subcategoría en el formulario | `useState` | **Validado.** La subcategoría se reinicia al cambiar la categoría, y las opciones salen de `['categories']` |
| **Filtros, búsqueda y página del listado** | `useState` | **Cuestionado: mejor en la URL** (`?search=&categoryCode=&page=`), con `useSearchParams` y `router.replace`. Con `useState` se pierden al recargar, al volver del detalle con "atrás" y al compartir el enlace, y la URL no cuesta nada extra. El texto de búsqueda se mantiene en `useState` mientras se escribe y se pasa a la URL con un *debounce* de ~300 ms |
| Diálogo de confirmación de eliminación | `useState` | **Validado.** Basta un `productToDelete: Product \| null`. El estado de carga del botón lo da `mutation.isPending`, sin un `useState` aparte |
| Mensajes de éxito o error tras mutar | (no contemplado) | Con un `useState` en la página alcanza. Una librería de *toasts* sería un lujo opcional |

## Conclusión

**Se valida la propuesta, con cuatro ajustes:**

1. **Sesión → React Context**, persistida en `localStorage` a través de un pequeño módulo de almacenamiento que también usa el cliente HTTP.
   - Incluye un estado `loading` para la hidratación.
   - Ante un 401 cierra la sesión y ejecuta `queryClient.clear()`.
   - El rol sirve solo para la UI.
2. **Datos del servidor → TanStack Query**, con la jerarquía de claves de la tabla anterior.
   - `invalidateQueries(['products', 'list'])` después de crear, editar o eliminar, y `setQueryData` o `removeQueries` para el detalle.
   - Subcategorías derivadas de `['categories']`.
3. **UI local → `useState`**, salvo **filtros y paginación, que van en la URL**.
4. **Redux queda descartado**, y el argumento se sostiene: hay un solo dato global que cambia dos veces por sesión, y el estado del servidor, que es el grueso de la app, ya lo cubre TanStack Query. Redux sumaría unos 13–15 KB y *boilerplate* sin resolver ningún problema que esta app tenga.

**Dependencias nuevas:** solo `@tanstack/react-query`, más `@tanstack/react-query-devtools` como dependencia de desarrollo.

**Cuándo reconsiderar:**

- **Zustand:** si aparece más estado global de cliente (preferencias, carrito, varios paneles que comparten selección).
- **Cookie `httpOnly` + BFF:** si la app sale del contexto de la prueba, para quitar el token del alcance de JavaScript.
- **`react-hook-form`:** si los formularios crecen bastante.
