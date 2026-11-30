# home-af workers

Backend de Home Asesores Inmobiliarios: **Cloudflare Workers + Hono + D1 + R2**.

Reconstruido a partir de las llamadas de `apps/react-desktop/src/lib/api.tsx` y los
schemas zod compartidos en `apps/packages/ts-shared/schemas.ts` (misma fuente de
verdad para frontend y backend).

## Requisitos

- Node 24+ (npm)
- Wrangler (`npm install` lo instala como devDependency)

> **Nota sobre la versión de wrangler:** está fijada en `4.104.0` a propósito.
> El workerd de las versiones recientes (p.ej. 1.20261127, wrangler 4.169) sufre
> un segfault tras ~45s sin peticiones en Linux con glibc/kernel recientes
> (Fedora 44 / kernel 6.19 en las pruebas) — incluso con un worker
> hello-world y en modo interactivo, así que no es culpa de esta aplicación.
> El workerd de wrangler 4.104.0 (junio 2026) es estable. Para reintentar con
> una versión nueva: subir `wrangler` y `compatibility_date` en
> `package.json`/`wrangler.jsonc`, y verificar que `npm run dev` sobreviva
> unos minutos inactivo.


## Puesta en marcha (desarrollo local)

```bash
cd apps/workers
npm install

# Ojo: npm bloquea los postinstall de esbuild/workerd (descargan el binario del runtime).
npm install-scripts approve esbuild
npm install-scripts approve workerd

# Solo la primera vez o si borraste .wrangler/ (estado local):
npm run migrate   # aplica migrations/ a la D1 local
npm run seed      # usuario admin + inmuebles de ejemplo + backfill de *_norm

npm run dev       # wrangler dev → http://localhost:3000
```

> `npm run seed` encadena `scripts/backfill-norm.mjs`: llena las columnas
> normalizadas de búsqueda (`search_norm`, `estado_norm`, `municipio_norm`)
> de las filas existentes, porque D1 no puede ejecutar JS dentro de SQL.
> Si algún día corrés la migración 0003 sobre datos propios, corré
> `npm run backfill` una vez (o `node scripts/backfill-norm.mjs --remote`
> en producción).

> **Importante:** antes de borrar `.wrangler/` (reset del estado local),
> **detené el dev server** (`Ctrl+C`). Wrangler construye en
> `.wrangler/tmp/bundle-*/` mientras corre: si le borrás la carpeta en vivo,
> el rebuild falla (`Could not resolve .../middleware-loader.entry.ts`) y el
> servidor queda colgado sin responder. El flujo correcto es:
> `Ctrl+C` → `rm -rf .wrangler` → `npm run migrate` → `npm run seed` → `npm run dev`.

El `dev` del frontend (`apps/react-desktop`) ya proxyfica `/api` a
`http://localhost:3000`, así que no hay que tocar nada ahí.

## Smoke test

Con `wrangler dev` corriendo en otra terminal:

```bash
npm run smoke
```

Ejercicio el contrato completo: registro, login, ping 401, rotación de refresh
tokens, subida y descarga de archivos (R2), CRUD de inmuebles con la unión
discriminada casa/terreno/otro, filtrado del listado público y logout.

## Seed

| Campo | Valor |
|---|---|
| Usuario | `admin` |
| Contraseña | `admin1234` |
| Rol | `admin` |

Cámbiala o crea usuarios nuevos con `POST /api/v1/users/register`.

El seed deja dos inmuebles: una **casa publicada** (visible en `/`) y un
**terreno en draft** (invisible en el listado público, editable desde el dash).

### Imágenes y datos demo

Con `wrangler dev` corriendo en otra terminal:

```bash
npm run seed:images
```

Sube las fotos de `assets/real-state/`, las registra en R2/D1 y crea ~10
inmuebles públicos (casas y terrenos) usando la primera foto como portada y el
resto como carrusel. Es idempotente: actualiza los inmuebles demo existentes en
lugar de duplicarlos. El manifiesto de uploads queda en
`.wrangler/seed-images.json` (ignorado por git).

## API

Todas las respuestas son JSON con un campo booleano `success`. Los errores
llevan `message` y, si son de validación, `errors` (mapa `campo → mensaje`).

### Autenticación

- `POST /api/v1/users/register` — `{ username, email, password }` → `{ success, user_id }`
- `POST /api/v1/users/login` — `{ username, password }` → `{ success, user_id, access_token, refresh_token }`
- `POST /api/v1/users/refresh` — `{ refresh_token }` → **rota ambos tokens** → `{ success, access_token, refresh_token }`
- `POST /api/v1/users/ping` — `Bearer <access>` → `{ success }`. **Responde 401 si el token es inválido**: el frontend usa ese status para refrescar y reintentar.
- `POST /api/v1/users/logout` — `Bearer` + `{ refresh_token }` → invalida la sesión.

El access token es un JWT HS256 (~15 min). El refresh token es opaco y vive en
la tabla `user_sessions` (status `valid`/`invalid`, expira a los 30 días). Las
contraseñas se hashean con PBKDF2 (SHA-256, 100k iteraciones) vía Web Crypto —
bcrypt no está disponible en Workers.

### Uploads

- `GET /api/v1/uploads/list` — `Bearer` → `{ success, uploads: Upload[] }`
- `POST /api/v1/uploads/new` — `Bearer`, multipart campo `file` (≤ 10 MB) → `{ success, uploads: Upload }` (el frontend lee `.uploads.id`)
- `GET /api/v1/uploads/:id` — **público** (lo usan los `<img src>`) → binario con su `Content-Type`

El contenido vive en R2 bajo la clave `uploads/<id>`; la fila en D1 guarda los
metadatos (`user_id`, `status`, `mime_type`, `size`).

### Inmuebles

- `GET /api/v1/inmuebles/list` — **público puro**: siempre solo `status='public'`,
  sin importar la sesión. Ordenado por `updated_at DESC, id DESC`. Acepta los
  filtros del catálogo como query params (todos opcionales, validados con
  `inmuebleSearchSchema` de ts-shared): `q` (texto libre), `tipo`, `contrato`,
  `estado`, `municipio`, `precio_min`, `precio_max`, `area_min`, `area_max`
  (precio/área en centésimas) → `{ success, inmuebles: Inmueble[] }`
- `GET /api/v1/inmuebles/list/all` — `Bearer` → todos los no borrados, para el dashboard
- `GET /api/v1/inmuebles/:id` — auth opcional: autenticado ve cualquier no borrador; anónimo solo públicos
- `POST /api/v1/inmuebles/new` — `Bearer` + `InmuebleInput` (unión discriminada por `tipo`;
  incluye `keywords: string[]` opcional, máx. 30) → `{ success, id }`
- `PUT /api/v1/inmuebles/:id` — ídem; solo el dueño o un admin
- `DELETE /api/v1/inmuebles/:id` — `Bearer`; borrado lógico (`status='to_delete'`),
  solo el dueño o un admin → `{ success, id }`. El inmueble deja de aparecer en
  `list`, `list/all` y `GET /:id`, pero la fila y sus imágenes se conservan.

**Búsqueda insensible a acentos/mayúsculas:** `q`, `estado` y `municipio` se
comparan contra copias normalizadas (`*_norm`: minúsculas, sin diacríticos,
ñ→n) que se recalculan en cada escritura — `jardin`, `GARDIN` y `Jardín`
encuentran lo mismo, y `queretaro` encuentra "Querétaro". `search_norm`
concatena título + descripción + asentamiento + las `keywords` manuales del
usuario. Ver `src/normalize.ts`. El camino de escala (FTS5) está documentado
en `docs/fts5.md`.

`publicacion` se guarda como JSON (portada, titulo, descripcion, contacto,
carrusel). Los campos con sufijo `00` son enteros en centésimas
(`precio00`, `area00`, `metros_*00`) — el frontend divide entre 100 al mostrar.

## Deploy real (Cloudflare)

```bash
npx wrangler d1 create home-af             # copia el database_id a wrangler.jsonc
npx wrangler r2 bucket create home-af-uploads
npx wrangler secret put JWT_SECRET
npm run migrate:remote
npm run seed:remote        # opcional
npm run deploy
```

## Notas de diseño

- **Listados separados por audiencia**: `GET /inmuebles/list` es público puro
  (solo publicados, sin importar la sesión) y `GET /inmuebles/list/all` requiere
  Bearer (todos los no borrados, para el dashboard). Así la página pública es
  inmune a contaminación por construcción: aunque un usuario con sesión válida
  visite el homepage, nunca verá drafts ni privados. El catálogo público usa
  `list` con filtros por query string; el dashboard usa `listAll`.
- El catálogo valida los filtros con el mismo `inmuebleSearchSchema` en
  backend (query params) y frontend (validateSearch de TanStack Router), con
  los rangos en centésimas (`precio00`/`area00`).
- El seed y las migraciones son re-ejecutables (`INSERT OR IGNORE`, `IF NOT EXISTS`).
