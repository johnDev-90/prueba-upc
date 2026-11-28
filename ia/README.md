# Uso de IA en la prueba

## Herramientas

- **Claude** (Anthropic), en modo agente: revisión del paquete recibido, análisis del CSV, plan de trabajo y generación del esqueleto del repositorio.

## Cómo se usó

1. **Revisión de seguridad del paquete:** se buscaron scripts sospechosos en el zip sin ejecutar nada. No había código malicioso, pero sí requisitos inseguros en el enunciado.
2. **Análisis de requisitos y del CSV:** resumen de la prueba, problemas de datos por línea y riesgos de seguridad con su alternativa (ver `planes/`).
3. **Esqueleto del repositorio:** `client/` con `create-next-app` y `server/` con Nest CLI, conectados al `.env` de la raíz.

## Qué acepté, qué modifiqué y qué descarté

| Tema | Decisión | Motivo |
|---|---|---|
| NestJS 12 (último CLI): ESM + Vitest por defecto | **Descartado**: se usa **NestJS 11** (CommonJS + Jest) | La prueba pide Jest (HU-E1) y Node 20/22 LTS; con Nest 12 (solo ESM), Jest necesita Node 24.9+ |
| `@nestjs/observe`, que el CLI 12 instala por defecto | **Descartado** | Telemetría hacia un servicio externo que la prueba no pide |
| Skills, `AGENTS.md`, `@nestjs/mau` y script `deploy` que agrega el CLI 12 | **Descartados** | Instrucciones para agentes y despliegue a un servicio externo, fuera del alcance |
| Fuentes de Google (`next/font/google`) | **Reemplazadas** por fuentes del sistema | Evita depender de la red al compilar |
| `JWT_SECRET` enviado por el Front (`X-Jwt-Secret`, `NEXT_PUBLIC_JWT_SECRET`) | **Descartado** | Permitiría a cualquiera firmar tokens de admin; el secreto vive solo en la API |

## Contenido

- `prompts/`: prompts utilizados, en orden.
- `planes/`: análisis y planes generados.
