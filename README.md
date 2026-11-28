# Prueba Técnica – Catálogo de Productos UPC

Aplicación full-stack para administrar un catálogo de productos identificados por código UPC.

| Carpeta | Contenido | Puerto |
|---|---|---|
| `client/` | Front: Next.js + TypeScript estricto + Tailwind CSS | 3001 |
| `server/` | API: NestJS + TypeScript, pruebas con Jest | 3000 |
| `data/` | `productos.csv`, fuente de la carga inicial | — |
| `ia/` | Documentación del uso de IA en la prueba | — |
| `docker-compose.yml` | PostgreSQL 16 (+ Adminer opcional) | 5432 / 8080 |

> Estado: esqueleto del proyecto. La lógica (modelo, carga, autenticación y CRUD) se agrega en los siguientes commits.

## Requisitos

- Node.js 20 LTS o 22 LTS y npm
- Docker Desktop (o Docker Engine + Compose v2)

## Variables de entorno

Hay **un solo `.env` en la raíz**, que leen los dos proyectos:

- La API lo carga con `@nestjs/config` (`server/src/app.module.ts`).
- El Front lo carga con `@next/env` (`client/next.config.ts`). Solo las variables `NEXT_PUBLIC_*` llegan al navegador.

El `.env` se incluye en el repositorio porque lo pide la prueba, y **solo contiene valores de desarrollo local**. `.env.example` documenta las mismas variables.

## Levantar el proyecto

```bash
# 1. Base de datos
docker compose up -d
docker compose ps          # el servicio "db" debe aparecer como (healthy)

# 2. API
cd server
npm install
npm run start:dev          # http://localhost:3000

# 3. Front (en otra terminal)
cd client
npm install
npm run dev                # http://localhost:3001
```

## Supuestos y decisiones

_Se completará a medida que avance el desarrollo._
