# Manejo de estado del Front

Análisis previo a construir `client/` (Next.js 16, App Router, React 19). Todavía no hay código: aquí se decide qué herramienta usar para cada tipo de estado y por qué.

## Contexto que condiciona la decisión

- **Alcance real:**
  - login;
  - una tabla con **todos** los productos del catálogo, sin paginar;
  - detalle;
  - formulario de alta y edición con Categoría → SubCategoría dependientes (HU-E3);
  - eliminación con confirmación.

  Hay dos roles: admin escribe y manager solo lee.
- **API:** está en otro origen (`:3000`) y autentica con `Authorization: Bearer`. El token dura 1 h y no hay refresh token.
- **Endpoints que usa el Front:**
  - `GET /products`: todos los productos.
  - `GET /products/:id`.
  - `GET /categories`.
  - `GET /categories/:code/subcategories`.
  - `POST /products`, `PUT /products/:id` y `DELETE /products/:id`.
- **Errores:** todos con la forma `{ statusCode, message, errors?: [{ field, messages }] }`. Los errores de validación son **400**, como pide el enunciado, y el UPC duplicado es **409**.
- **Consecuencia de guardar el token en `localStorage`:** el servidor de Next no puede leerlo. Todas las llamadas a la API se hacen desde el navegador, en Client Components.

### Cambios pendientes en la API para alinearla con este plan

Hoy el backend no coincide con estas decisiones. Hay que ajustarlo antes del Front:

| Hoy | Debe quedar |
|---|---|
| `GET /products` paginado (`page`, `pageSize`, máximo 100) | Devuelve todos los productos. Se mantiene el `search` opcional o se quita, según si el filtro se hace en el Front |
| Sin endpoint de subcategorías | Nuevo `GET /categories/:code/subcategories` (404 si la categoría no existe) |
| Subcategoría inexistente al crear o editar → 422 | Pasa a **400**, con el error en el campo `subCategoryCode` |

## 1. Estado global de cliente: sesión

Datos: `accessToken`, `user` (`id`, `username`, `role`) y si la sesión ya se leyó del almacenamiento.

| Opción | Encaje con esta app | Bundle (aprox., min+gzip) | Curva de aprendizaje |
|---|---|---|---|
| **React Context + `useState`** | Suficiente: es un solo objeto que cambia dos veces por sesión (login y logout), así que los re-renders no importan | 0 KB | Nula |
| Zustand (+ `persist`) | También encaja: el token se puede leer fuera de React y `persist` resuelve la hidratación. No compensa una dependencia por un solo dato | ~1 KB | Baja |
| Redux Toolkit | Sobra: store, slices y Provider para un solo dato | ~13–15 KB | Media |
| `useState` en el layout | No alcanza: habría que pasar la sesión por props a toda la app | 0 KB | Nula |

**Decisión: React Context, persistido en `localStorage`.** Con tres precisiones:

1. **Módulo de token fuera de React.** El cliente HTTP agrega `Authorization` y reacciona a los 401, pero no es un componente. Un módulo `lib/session-storage.ts` (`get`, `set`, `clear`) es la única puerta a `localStorage`, y lo usan tanto el Provider como el cliente HTTP.
2. **Estado `loading` durante la hidratación.** En el servidor no existe `localStorage`, así que el primer render siempre ocurre "sin sesión".
   - El Provider expone `status: 'loading' | 'authenticated' | 'anonymous'` y lee el almacenamiento después del primer render.
   - Las rutas protegidas redirigen a `/login` solo cuando el estado es `anonymous`, nunca durante `loading`.
3. **`queryClient.clear()` en el logout y ante un 401.** Se borra la sesión, se vacía la caché, para que el siguiente usuario no vea los datos del anterior, y se redirige a `/login`. El mismo flujo aplica si `exp` del JWT ya pasó al cargar la página.

El rol en el Front es **solo para la UI**: sirve para ocultar acciones a manager. La autorización real la aplica la API en cada petición (`RolesGuard`).

## 2. Estado del servidor: productos, categorías y subcategorías

| Opción | Encaje con esta app | Bundle (aprox.) | Curva de aprendizaje |
|---|---|---|---|
| **TanStack Query v5** | Muy bueno: caché por clave, `useMutation` con estados de carga y error, `invalidateQueries` y `enabled` para queries dependientes | ~13 KB | Media-baja |
| SWR | Bueno para lecturas y más liviano, pero las mutaciones y la invalidación son más manuales | ~5 KB | Baja |
| RTK Query | Arrastra Redux Toolkit, que ya se descartó | ~13 KB + RTK | Media |
| `useEffect` + `useState` | Hay que resolver a mano la carga, los errores, la caché, el refresco tras mutar y las condiciones de carrera al cambiar de categoría | 0 KB | Baja al inicio, cara después |

**Decisión: TanStack Query.**

| Query key | Endpoint | Política |
|---|---|---|
| `['products']` | `GET /products` (todos) | Valores por defecto |
| `['products', id]` | `GET /products/:id` | Valores por defecto |
| `['categories']` | `GET /categories` | `staleTime` largo (~10 min): casi no cambian |
| `['subcategories', categoryCode]` | `GET /categories/:code/subcategories` | `enabled: !!categoryCode`, para que no se pida nada hasta elegir una categoría |

Después de mutar:

- **Crear, editar o eliminar:** `invalidateQueries({ queryKey: ['products'] })`. Como `['products', id]` comparte el prefijo, el detalle también se invalida con la misma llamada.
- **Eliminar:** además, `removeQueries({ queryKey: ['products', id] })`, para que el detalle borrado no quede en caché.

Otros puntos:

- `retry: false` para 4xx. No tiene sentido reintentar un 400, 401, 403, 404 o 409. Se reintenta una vez ante errores de red o 5xx.
- `QueryClientProvider` va en un Client Component (`app/providers.tsx`), con el `QueryClient` creado en `useState`.
- Las DevTools de TanStack solo se cargan en desarrollo.

### HU-E3: Categoría → SubCategoría

1. El formulario guarda `categoryCode` y `subCategoryCode` en `useState`.
2. Al cambiar la categoría, el manejador del `onChange` hace `setSubCategoryCode('')` y así **limpia la selección**. Se hace en el evento, no en un `useEffect`, para no sobrescribir la subcategoría al cargar un producto en edición.
3. La nueva clave `['subcategories', categoryCode]` hace que TanStack Query **recargue las subcategorías**. Si esa categoría ya se había consultado, se muestran al instante desde la caché.
4. Mientras no haya categoría elegida, o la query esté cargando, el selector de subcategoría queda deshabilitado.

## 3. Estado local de UI

| Estado | Herramienta | Detalle |
|---|---|---|
| Formulario de producto (descripción, UPC, categoría, subcategoría) | `useState` | No hace falta `react-hook-form`. Los errores 400 se muestran junto a cada campo usando `errors[].field`, y el 409 de UPC duplicado va en el campo `upcCode`. La validación del navegador es solo ayuda: la regla final la pone la API |
| Filtro de búsqueda de la tabla (si se incluye) | `useState` | Filtra en el cliente sobre `['products']`, con `useMemo`. Como la tabla ya tiene todos los productos, no hace falta otra petición |
| Diálogo de confirmación de eliminación | `useState` | `productToDelete: Product \| null`. El estado de carga del botón lo da `mutation.isPending` |
| Mensajes de éxito o error tras mutar | `useState` | En la página; una librería de *toasts* sería opcional |

## Conclusión

| Tipo de estado | Herramienta |
|---|---|
| Sesión (token, usuario, rol) | **React Context** + `localStorage`, con módulo de token fuera de React, estado `loading` y `queryClient.clear()` en el logout y ante un 401 |
| Datos del servidor | **TanStack Query**: `['products']`, `['products', id]`, `['categories']` y `['subcategories', categoryCode]` con `enabled`; `invalidateQueries(['products'])` tras crear, editar o eliminar |
| UI local (formularios, búsqueda, confirmación) | **`useState`** |

**Dependencias nuevas:** solo `@tanstack/react-query`, más `@tanstack/react-query-devtools` como dependencia de desarrollo.

## Deuda técnica documentada

- **Token en `localStorage`.** Cualquier script que logre ejecutarse en la página (XSS) puede leerlo.
  - **Alternativa robusta:** una cookie `httpOnly` emitida por una ruta de Next que haga de proxy (patrón BFF). Cambia el diseño de la API: cookies, protección CSRF y CORS con credenciales. No cabe en el tiempo de la prueba.
  - **Mitigaciones que sí se aplican:** expiración de 1 h, React escapa todo el contenido, no se usa `dangerouslySetInnerHTML` y se puede agregar una Content Security Policy en `next.config.ts`.

## Qué se descartó y por qué

| Descartado | Motivo |
|---|---|
| **Redux Toolkit** | Hay un solo dato global de cliente que cambia dos veces por sesión, y el estado del servidor ya lo cubre TanStack Query. Sumaría ~13–15 KB y *boilerplate* sin resolver nada |
| **RTK Query** | Depende de Redux Toolkit |
| **Zustand** | Técnicamente válido, pero una dependencia más para un solo dato. Se reconsideraría si apareciera más estado global de cliente |
| **SWR** | Ahorra ~8 KB, pero las mutaciones y la invalidación son más manuales que en TanStack Query |
| **`useEffect` + `useState` para pedir datos** | Obliga a reimplementar caché, estados de carga y error, refresco tras mutar y control de carreras |
| **Paginación en el Front y filtros en la URL** | La prueba pide una tabla con todos los productos. Paginar y sincronizar la URL agrega complejidad que no exige ningún requisito y no cabe en el tiempo. La búsqueda, si se incluye, queda en `useState` |
| **Claves `['products', 'list', filtros]` y `['products', 'detail', id]`** | Sin paginación ni filtros en el servidor basta con `['products']` y `['products', id]` |
| **Derivar las subcategorías de `['categories']`** | HU-E3 pide que al cambiar la categoría se recarguen las subcategorías. Una query propia, `['subcategories', categoryCode]` con `enabled`, lo cumple de forma explícita, con su propio estado de carga |
| **Error 422 para validaciones** | El enunciado pide 400 para los errores de validación. Una subcategoría inexistente también responde 400 |
| **Actualizaciones optimistas** | La API puede rechazar con 400 o 409, y revertir agrega complejidad sin beneficio visible en una app de este tamaño |
| **`react-hook-form`** | Son 4 campos: `useState` alcanza. Se reconsideraría si los formularios crecieran |
| **Cookie `httpOnly` + BFF** | Más segura que `localStorage`, pero cambia el diseño de la API y no cabe en el tiempo. Queda como deuda técnica |
