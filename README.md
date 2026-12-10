<div align="center">
  <img src="public/icons/icon-192x192.png" alt="Stroke Logo" width="96" height="96" />

  <h1>Stroke</h1>

  <p>
    <strong>Bitácora personal de lectura e instalable como PWA.</strong><br />
    Buscá libros, organizá tu biblioteca, registrá tu progreso página a página, calificá con precisión y llevá notas por capítulo.
  </p>

  <p>
    <a href="https://stroke-zeta.vercel.app" target="_blank"><strong>Explorar la app en vivo »</strong></a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Angular-22-DD0031?style=for-the-badge&logo=angular&logoColor=white" alt="Angular 22" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/SCSS-Modular-CC6699?style=for-the-badge&logo=sass&logoColor=white" alt="SCSS" />
    <img src="https://img.shields.io/badge/PWA-Instalable-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA" />
    <img src="https://img.shields.io/badge/Neon_Auth-OAuth-00E599?style=for-the-badge&logo=postgresql&logoColor=black" alt="Neon Auth" />
    <img src="https://img.shields.io/badge/Vercel-Deploy-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
  </p>
</div>

---

## Tabla de contenidos

- [Acerca del proyecto](#acerca-del-proyecto)
- [Características principales](#características-principales)
- [Estrategia de catálogo multi-API](#estrategia-de-catálogo-multi-api)
- [Arquitectura y stack tecnológico](#arquitectura-y-stack-tecnológico)
- [Soporte PWA](#soporte-pwa)
- [Requisitos previos](#requisitos-previos)
- [Instalación y ejecución local](#instalación-y-ejecución-local)
- [Scripts disponibles](#scripts-disponibles)
- [Despliegue en Vercel](#despliegue-en-vercel)

---

## Acerca del proyecto

**Stroke** nace como una aplicación web progresiva enfocada en lectores que buscan una experiencia limpia, rápida y sin fricción para gestionar su historial de lectura. A diferencia de plataformas sobrecargadas, prioriza el seguimiento detallado —desde el progreso por página hasta apuntes divididos por capítulo— con una interfaz responsiva, tema claro/oscuro y comportamiento cercano a una app nativa en dispositivos móviles.

Este repositorio aloja el **frontend** de la aplicación, diseñado como una capa de presentación desacoplada que se comunica con una API REST privada encargada de la persistencia en PostgreSQL (Neon), la validación de sesiones y la orquestación de proveedores externos de libros.

---

## Características principales

- **Búsqueda y descubrimiento de libros:** Consulta paginada de catálogo con normalización de portadas, limpieza de entidades HTML y enriquecimiento automático de metadatos.
- **Gestión de biblioteca personal:** Organización por estados de lectura:
  - *Quiero leer*
  - *Leyendo*
  - *Leído*
  - *Abandonado*
- **Seguimiento de progreso y fechas:** Registro de página actual sobre páginas totales, además de fechas de inicio y finalización de cada lectura.
- **Calificación granular y reseñas:** Puntuación numérica de **0 a 100** mapeada visualmente a estrellas fraccionadas (20 puntos por estrella) junto con reseñas personales.
- **Notas por capítulo:** Espacio estructurado para guardar citas, ideas y reflexiones asociadas a capítulos específicos de cada libro.
- **Tema claro y oscuro (Light / Dark Mode):** Interfaz construida en SCSS modular con identidad visual y logotipos adaptativos.
- **Autenticación segura:** Inicio de sesión con Google mediante **Neon Auth**, validación por sesión/token y renovación controlada contra el backend.

---

## Estrategia de catálogo multi-API

Para evitar resultados incompletos, portadas faltantes o sinopsis en idiomas incorrectos, el catálogo de Stroke no depende de un único proveedor. El backend orquesta **3 APIs de libros en cascada** (manteniendo las credenciales protegidas fuera del cliente):

| Prioridad | Proveedor | Rol dentro de Stroke |
| :--- | :--- | :--- |
| **1. Principal** | **Google Books API** | Motor principal de búsqueda paginada, obtención de ISBN, autores, editorial, cantidad de páginas y metadatos base. |
| **2. Respaldo** | **Apple Books API** | Enriquecimiento en cascada para recuperar sinopsis en español y portadas limpias cuando Google Books no devuelve datos suficientes. |
| **3. Respaldo** | **Open Library API** | Fallback complementario (por ISBN y por título/autor) para completar datos bibliográficos y asegurar disponibilidad de portadas. |

```text
[Stroke Frontend (Angular)]
          │
          ▼
[Stroke Backend API (Express)]
          │
          ├── 1. Google Books API  ──► Búsqueda principal y metadatos
          ├── 2. Apple Books API   ──► Respaldo de sinopsis (ES) y portadas
          └── 3. Open Library API  ──► Respaldo bibliográfico e imágenes (ISBN / título+autor)
```

---

## Arquitectura y stack tecnológico

### Frontend (este repositorio)
- **Framework:** Angular 22 (Standalone Components, `ChangeDetectionStrategy.OnPush`).
- **Estado y reactividad:** Angular Signals (`signal`, `computed`) y pipelines reactivos con RxJS.
- **Estilos:** SCSS estructurado con variables de tema para soporte Light/Dark y diseño *mobile-first*.
- **PWA:** `@angular/service-worker` + `@angular/pwa` (`manifest.webmanifest`, `ngsw-config.json`).

### Backend y servicios (repositorio privado)
- **API:** Node.js + Express (protección con Helmet, CORS configurable y Rate Limiting).
- **Base de datos:** PostgreSQL serverless en **Neon**.
- **Autenticación:** **Neon Auth** con verificación JWT mediante JWKS.

---

## Soporte PWA

Stroke está configurada como una **Progressive Web App** completa:
- **Instalable** en Android, iOS (`apple-touch-icon`) y navegadores de escritorio.
- **Íconos adaptativos** (`72x72` hasta `512x512`, incluyendo soporte `maskable`).
- **Caché de assets estáticos** mediante Angular Service Worker en builds de producción.
- **`launch_handler` (`focus-existing`)** para reutilizar la instancia abierta de la app sin recargar desde cero.

> **Nota:** El Service Worker de Angular se activa únicamente en compilaciones de producción (`npm run build`), no en el servidor de desarrollo (`npm start`).

---

## Requisitos previos

- **Node.js:** `v22.22.3` o superior (compatible con Angular 22)
- **npm:** `v10` o superior
- **Angular CLI:** `v22`
- Una instancia del backend de Stroke corriendo localmente o desplegada.

---

## Instalación y ejecución local

1. **Cloná el repositorio:**

```bash
git clone https://github.com/adriehn/stroke-frontend.git
cd stroke-frontend
```

2. **Instalá las dependencias:**

```bash
npm install
```

3. **Configurá los entornos:**

Editá `src/environments/environment.development.ts` (y `src/environments/environment.ts` para producción) sin barra final (`/`) en las URLs base:

```ts
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
  neonAuthUrl: 'https://<tu-instancia>.neonauth.<region>.aws.neon.tech/neondb/auth'
};
```

4. **Levantá el servidor de desarrollo:**

```bash
npm start
```

La aplicación quedará disponible en `http://localhost:4200`.

---

## Scripts disponibles

| Comando | Descripción |
| :--- | :--- |
| `npm start` | Inicia el servidor de desarrollo local (`ng serve`). |
| `npm run build` | Compila el proyecto en modo producción con Service Worker habilitado en `dist/StrokeFrontend/browser`. |
| `npm run watch` | Compila en modo desarrollo observando cambios en tiempo real. |
| `npm test` | Ejecuta la suite de pruebas unitarias. |

---

## Despliegue en Vercel

El repositorio está preparado para despliegue continuo en **Vercel**:

- **Root Directory:** *(raíz del repositorio)*
- **Build Command:** `npm run build`
- **Output Directory:** `dist/StrokeFrontend/browser`
- **SPA Routing:** Configurado en `vercel.json` para redirigir las rutas del router de Angular hacia `index.html`.

Asegurate de registrar el dominio de producción en:
1. **Neon Auth** (*Trusted Origins*) para habilitar el flujo OAuth con Google.
2. **Stroke Backend** (orígenes permitidos en CORS).

---

<div align="center">
  Desarrollado por <a href="https://github.com/adriehn">Adrián González</a>
</div>