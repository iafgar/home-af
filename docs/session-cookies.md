# Sesión con cookies HttpOnly

La sesión se transporta en cookies, no en `localStorage`. Los tokens ya no son
accesibles desde JavaScript: un XSS puede actuar dentro de la página, pero no
puede leer ni exfiltrar los tokens.

## Cookies

| Cookie          | Contenido              | Atributos                                                                 |
| --------------- | ---------------------- | ------------------------------------------------------------------------- |
| `access_token`  | JWT HS256 (15 min)     | `HttpOnly; Secure*; SameSite=Strict; Path=/api/v1; Max-Age=900`           |
| `refresh_token` | Token opaco (30 días)  | `HttpOnly; Secure*; SameSite=Strict; Path=/api/v1/users; Max-Age=2592000` |

`*` `Secure` se activa solo cuando la petición llega por `https` (en
`wrangler dev` sobre `http://localhost` se omite para que el navegador acepte la
cookie).

- El `refresh_token` solo se envía a `/api/v1/users/*` (login, refresh, logout,
  sesiones). El `access_token` se envía a todo `/api/v1/*`.
- `login` y `refresh` **no devuelven los tokens en el body**; solo setean las
  cookies. `logout` las borra.
- `SameSite=Strict` es la barrera CSRF: un sitio externo no puede hacer que el
  navegador adjunte las cookies a una petición.

## ⚠️ Advertencia de despliegue: mismo origen / mismo sitio

Las cookies **solo funcionan si el frontend y la API comparten sitio**. Si se
separan, el login puede responder `success: true` pero las peticiones
siguientes llegan sin cookies y la API responde 401 (el usuario queda en un
ciclo de "login correcto pero sin sesión").

### Caso actual (recomendado): mismo origen

Frontend y API en el mismo host:

- **Desarrollo**: Vite sirve el SPA y hace proxy de `/api` al worker
  (`localhost:5173` → `localhost:3000`); para el navegador todo es el mismo
  origen.
- **Producción**: servir el SPA desde el mismo dominio que el worker (o detrás
  de un proxy que enrute `/api/*` al worker).

Con esto la configuración actual funciona sin cambios.

### Mismo sitio, distintos subdominios

Ejemplo: SPA en `app.ejemplo.com` y API en `api.ejemplo.com`. `SameSite=Strict`
sigue enviando las cookies (el sitio es `ejemplo.com`), pero cambia el origen,
así que hay que:

1. Compartir la cookie entre subdominios: `Domain=.ejemplo.com` (y mantener
   `Secure`).
2. Habilitar CORS con credenciales en el worker:
   `Access-Control-Allow-Origin: https://app.ejemplo.com` (nunca `*`),
   `Access-Control-Allow-Credentials: true`, y permitir el header
   `Content-Type` en el preflight.
3. En el frontend, usar `fetch(..., { credentials: "include" })` en todas las
   llamadas.

### Sitios distintos

Ejemplo: SPA en `algo.pages.dev` y API en `algo.workers.dev`. Las cookies de
`SameSite=Strict` **no se envían** en peticiones cross-site; habría que pasar a
`SameSite=None` (que exige `Secure`) y, al perder la barrera CSRF de
`SameSite`, agregar protección explícita:

1. Cambiar `SameSite` a `None` en `apps/workers/src/cookies.ts` y forzar
   `Secure`.
2. CORS con credenciales (igual que el caso anterior).
3. `fetch(..., { credentials: "include" })` en el frontend.
4. Protección CSRF: token double-submit o verificar el header `Origin` contra
   una lista de orígenes permitidos en `requireAuth`.

En resumen: **no separes el SPA y la API en sitios distintos sin revisar esta
sección**; la configuración por defecto está pensada para mismo origen.

## Migración desde localStorage

La migración `apps/workers/migrations/0002_invalidate_legacy_sessions.sql`
invalida todas las sesiones creadas antes del cambio, de modo que ningún
refresh token que haya quedado en un `localStorage` sigue siendo válido. El
frontend además borra esas claves al arrancar (`src/main.tsx`).
