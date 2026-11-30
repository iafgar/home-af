# Sesión con cookie HttpOnly

La sesión se transporta en una **única cookie**, no en `localStorage` ni en
headers `Authorization`. El token es opaco: JavaScript no puede leerlo, así que
un XSS puede actuar dentro de la página, pero no puede exfiltrar la sesión.

## Cookie

| Cookie          | Contenido                    | Atributos                                                       |
| --------------- | ---------------------------- | --------------------------------------------------------------- |
| `session_token` | Token opaco (32 bytes hex)   | `HttpOnly; Secure*; SameSite=Strict; Path=/api/v1; Max-Age=30d` |

`*` `Secure` se activa solo cuando la petición llega por `https` (en
`wrangler dev` sobre `http://localhost` se omite para que el navegador acepte la
cookie).

- `login` crea una fila en `user_sessions` y setea la cookie. **El token no
  viaja en el body.**
- `logout` invalida la fila y borra la cookie.
- `SameSite=Strict` es la barrera CSRF: un sitio externo no puede hacer que el
  navegador adjunte la cookie a una petición.
- `Path=/api/v1` evita que la cookie se envíe al servir el SPA.

## Por qué un solo token

Antes había un JWT de acceso (15 min) + un refresh token que rotaba en cada
`/refresh`. Eso obligaba al frontend a coordinar refreshes concurrentes (carrera
que invalidaba sesiones) y dejaba el JWT válido hasta 15 minutos después de
cerrar sesión.

Ahora cada petición autenticada consulta la fila de `user_sessions`:

```
token de la cookie → SHA-256 → WHERE token_hash = ? AND status = 'valid' AND expires_at > now
```

- Revocar una sesión (logout, `DELETE /me/sessions/:id`, `logout-all`, cambio de
  contraseña) surte efecto **en la siguiente petición**, en cualquier
  dispositivo.
- En D1 solo se guarda el hash: una fuga de la base no expone tokens usables.
- La expiración es de 30 días y se renueva con el uso (sliding), como máximo
  una escritura por hora por sesión.
- El costo es una consulta a D1 por petición autenticada. Para este volumen es
  aceptable; si crece, se puede añadir una caché en memoria con TTL corto.

Las sesiones guardan `user_agent` e `ip` para que la página de cuenta muestre
dispositivos reconocibles. Las sesiones expiradas se excluyen de la lista; se
pueden purgar periódicamente con:

```sql
DELETE FROM user_sessions WHERE expires_at <= unixepoch() OR status = 'invalid';
```

## ⚠️ Despliegue: mismo origen / mismo sitio

Las cookies **solo funcionan si el frontend y la API comparten sitio**. Si se
separan, el login puede responder `success: true` pero las peticiones
siguientes llegan sin cookie y la API responde 401 (el usuario queda en un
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
sigue enviando la cookie (el sitio es `ejemplo.com`), pero cambia el origen,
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

## Frontend

- `authFetch` no reintenta: ante un 401 emite `session-expired`; `main.tsx`
  limpia el perfil cacheado y navega a `/dash/login`.
- Mientras la sesión se está cerrando (`markSessionEnding`), el `ToastProvider`
  descarta los toasts de error: las peticiones que estaban en vuelo reciben 401
  por la revocación y no deben mostrarse como fallos.
- El logout limpia el estado local en `finally` y avisa a las demás pestañas
  con `BroadcastChannel`, aunque la red falle.
- La migración `0002_invalidate_legacy_sessions.sql` invalidó las sesiones de
  la época de `localStorage`, y `0004_opaque_sessions.sql` recrea la tabla con
  el esquema de token opaco. `src/main.tsx` borra las claves antiguas al
  arrancar.
