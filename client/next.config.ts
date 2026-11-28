import { realpathSync } from "node:fs";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// Un solo .env en la raíz del repositorio, compartido con la API.
// Solo las variables NEXT_PUBLIC_* llegan al navegador.
loadEnvConfig(path.resolve(process.cwd(), ".."));

const nextConfig: NextConfig = {
  turbopack: {
    // Raíz con la ruta real (mayúsculas incluidas). En Windows, si la carpeta se
    // abre como "desktop" en vez de "Desktop", Node carga React dos veces
    // ("Invalid hook call"). También evita que use el package-lock.json del Escritorio.
    root: realpathSync.native(process.cwd()),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
