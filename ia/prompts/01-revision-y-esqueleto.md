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
