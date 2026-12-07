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

# Secreto del endpoint interno de purga en local:
cp .dev.vars.example .dev.vars

# Solo la primera vez o si borraste .wrangler/ (estado local):
npm run db:migrate   # aplica migrations/ a la D1 local
npm run db:seed      # admin + 10 inmuebles demo

npm run dev          # wrangler dev → http://localhost:3000
```

`npm run db:seed` crea el admin si falta y carga los datos demo. Arranca
`wrangler dev` si no hay un servidor respondiendo en `:3000`, y lo detiene al
terminar. Si ya tenés uno corriendo, lo reutiliza. El comando no ejecuta el
backfill de `*_norm`: la API lo calcula al escribir. Para datos legacy, corré
`npm run db:backfill` una vez después de migrar.

> **Reset local:** `npm run db:reset` borra `.wrangler/` (D1 + R2 + manifiesto
> de imágenes), aplica migraciones y vuelve a sembrar. Pide confirmación;
> usá `--yes` para automatizarlo y `--kill` si hay un servidor en `:3000`.
> `--no-demo` deja solo el admin. No toca la D1 ni el R2 remotos.

La guía completa de migraciones, seeds y reset está en
[`docs/database.md`](../../docs/database.md).

El `dev` del frontend (`apps/react-desktop`) ya proxyfica `/api` a
`http://localhost:3000`, así que no hay que tocar nada ahí.

## Smoke test

Con `wrangler dev` corriendo en otra terminal:

```bash
npm run test:smoke
```

Ejercicio el contrato completo: registro, login, sesiones y revocación
inmediata, subida y descarga de archivos (R2), CRUD de inmuebles con la unión
discriminada casa/terreno/otro, filtrado del listado público, borrado en dos
fases (marcado `to_delete` + purga física) y logout.

## Seed y datos demo

| Campo | Valor |
|---|---|
| Usuario | `admin` |
| Contraseña | `admin1234` |
| Rol | `admin` |

`db:seed` crea el admin por defecto y carga los demos. El admin existente no
se modifica; para crearlo con otra contraseña usá `--admin-password` o
`--password-stdin`.

```bash
npm run db:seed                 # local: admin + demos
npm run db:seed:admin           # local: solo admin
npm run db:seed:demo            # local: solo demos (API ya corriendo)
npm run db:seed:remote          # remoto: admin (+ demos si API_URL)
```

- En local, `db:seed` reutiliza un `wrangler dev` que ya responda en `:3000`;
  si no hay ninguno, lo arranca y lo detiene al terminar. `--kill` lo reinicia.
- Los demos suben las fotos de `assets/real-state/`, las registran en R2/D1 y
  crean ~10 inmuebles públicos (casas y terrenos). Es idempotente por título:
  actualiza los existentes en vez de duplicarlos.
- El manifiesto de uploads queda en `.wrangler/seed-images.<host>.json`, un
  archivo por API/base para no mezclar IDs entre local y remoto.
- En remoto, los demos solo se cargan si pasás `--api-url` o `API_URL`.
- El seed no ejecuta el backfill de `*_norm`; usalo explícitamente si migraste
  datos legacy.

## Crear usuarios desde la CLI

El registro público (`POST /users/register`) siempre crea rol `user`. Para
elegir el rol, o para crear el primer admin sin depender de la API, usa el
script que escribe directo en D1. Si el usuario ya existe, falla; con
`--if-exists skip` lo omite sin tocarlo. El admin por defecto (`admin` /
`admin1234`) se crea con `npm run db:seed:admin`.

```bash
# Local (rol "user" por defecto)
npm run db:create-user -- --username maria --email maria@example.com --password 'claveSegura1'

# Producción, con rol admin
npm run db:create-user:remote -- --username admin2 --email admin2@example.com --role admin --password 'claveSegura1'
```

Para no dejar la contraseña en el historial:

```bash
read -rs HOME_AF_PASSWORD
printf %s "$HOME_AF_PASSWORD" | npm run db:create-user -- \
  --username maria --email maria@example.com --password-stdin
```

Opciones, validaciones y resolución de problemas:
[`docs/create-user.md`](../../docs/create-user.md).

## API

Todas las respuestas son JSON con un campo booleano `success`. Los errores
llevan `message` y, si son de validación, `errors` (mapa `campo → mensaje`).

### Autenticación

La sesión es **un único token opaco** que viaja en la cookie HttpOnly
`session_token`. No hay access/refresh tokens ni endpoint de refresh: cada
petición autenticada valida la fila en D1, así que cerrar una sesión surte
efecto en la siguiente petición.

- `POST /api/v1/users/register` — `{ username, email, password }` → `{ success, user_id }`
- `POST /api/v1/users/login` — `{ username, password }` → `{ success, user_id }` + cookie
- `POST /api/v1/users/logout` — invalida la sesión y borra la cookie
- `GET /api/v1/users/me` — `{ success, user }`; **401 si la sesión no vale**
- `GET /api/v1/users/me/sessions` — sesiones activas (sin tokens)
- `DELETE /api/v1/users/me/sessions/:id` — cierra una sesión puntual
- `POST /api/v1/users/logout-all` — cierra todas menos la actual

En `user_sessions` solo se guarda el hash SHA-256 del token, junto con
`user_agent`, `ip`, `created_at`, `last_used_at` y `expires_at` (30 días,
renovados con el uso). Las contraseñas se hashean con PBKDF2 (SHA-256, 100k
iteraciones) vía Web Crypto — bcrypt no está disponible en Workers. Detalles y
despliegue de cookies en `docs/session-cookies.md`.

### Uploads

- `GET /api/v1/uploads/list` — `sesión` → `{ success, uploads: Upload[] }`
- `POST /api/v1/uploads/new` — `sesión`, multipart campo `file` (≤ 10 MB) → `{ success, uploads: Upload }` (el frontend lee `.uploads.id`)
- `GET /api/v1/uploads/:id` — **público** (lo usan los `<img src>`) → binario con su `Content-Type`

El contenido vive en R2 bajo la clave `uploads/<id>`; la fila en D1 guarda los
metadatos (`user_id`, `visibility`, `mime_type`, `size`). Los uploads en
`visibility='to_delete'` desaparecen de `uploads/list` y de `GET /uploads/:id` en
cuanto se marcan; su borrado físico (R2 + D1) lo hace la purga interna tras el
periodo de gracia.

### Inmuebles

- `GET /api/v1/inmuebles/list` — **público puro**: siempre solo `visibility='public'`,
  sin importar la sesión. Ordenado por `updated_at DESC, id DESC`. Acepta los
  filtros del catálogo como query params (todos opcionales, validados con
  `inmuebleSearchSchema` de ts-shared): `q` (texto libre), `tipo`, `contrato`,
  `estado`, `municipio`, `precio_min`, `precio_max`, `area_min`, `area_max`
  (precio/área en centésimas) → `{ success, inmuebles: Inmueble[] }`
- `GET /api/v1/inmuebles/list/all` — `sesión` → todos los no borrados, para el dashboard
- `GET /api/v1/inmuebles/:id` — auth opcional: autenticado ve cualquier no eliminado (públicos y privados); anónimo solo públicos
- `POST /api/v1/inmuebles/new` — `sesión` + `InmuebleInput` (unión discriminada por `tipo`;
  incluye `keywords: string[]` opcional, máx. 30) → `{ success, id }`
- `PUT /api/v1/inmuebles/:id` — ídem; solo el dueño o un admin. Las imágenes
  que se quitan de `publicacion` (portada/carrusel) se marcan `to_delete` si
  ningún otro inmueble vivo las referencia.
- `PUT /api/v1/inmuebles/:id/visibility` — `sesión` + `{ visibility: "public" | "private" }`;
  solo el dueño o un admin. Cambio rápido desde el dashboard sin reenviar el
  formulario. `to_delete` se rechaza (para eso está `DELETE /:id`).
- `DELETE /api/v1/inmuebles/:id` — `sesión`; solo el dueño o un admin
  → `{ success, id }`. Fase 1 del borrado: marca el inmueble y sus imágenes
  huérfanas como `visibility='to_delete'`, así que desaparecen de `list`,
  `list/all`, `GET /:id` y la biblioteca. La fila y los objetos R2 se borran de
  verdad en la purga interna.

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

### Papelera

Modelo de visibilidad: inmuebles `public | private | to_delete`; archivos
`public | to_delete`. `private` absorbe al antiguo `draft` y los archivos no
tienen visibilidad privada (o se usan o están en papelera).

- `GET /api/v1/trash` — `sesión` → `{ success, grace_seconds, inmuebles, uploads }`.
  Un usuario ve solo sus elementos marcados `to_delete`; un admin ve los de
  todos (con `username` para identificar al dueño).
- `POST /api/v1/trash/inmuebles/:id/restore` — dueño o admin. Devuelve el
  inmueble como `visibility='private'` (nunca revive público por accidente) y
  restaura sus imágenes ocultadas por el borrado.
- `POST /api/v1/trash/uploads/:id/restore` — dueño o admin. Vuelve a
  `visibility='public'` y limpia `deleted_at`.

### Interno (cron)

- `POST /api/v1/internal/purge` — **no usa sesión de usuario**. Requiere el
  header `X-Purge-Token` con el valor de `PURGE_SECRET` (HTTP 401 sin él).
  Body opcional `{ "grace_seconds": 0 }` (rango 0..30 días) para operaciones
  manuales o pruebas; sin body usa `PURGE_GRACE_SECONDS` (7 días por defecto)
  → `{ success, grace_seconds, purged_uploads, purged_inmuebles, skipped_referenced }`

La purga:
1. Toma uploads `to_delete` cuya `deleted_at` ya cumplió la gracia.
2. Descarta (y cuenta en `skipped_referenced`) los que volvieron a ser
   referenciados por un inmueble vivo: protección de imágenes compartidas.
3. Borra primero los objetos de R2 y después las filas de D1; si D1 falla, la
   siguiente corrida reintenta sin dejar huérfanos en R2.
4. Borra físicamente los inmuebles `to_delete` cuya `updated_at` ya cumplió la
   gracia.
5. Procesa en lotes de 500 y es idempotente: una corrida sin trabajo devuelve
   los contadores en 0.

La misma función `purgar()` se ejecuta con el **Cron Trigger** de Cloudflare
(`triggers.crons` en `wrangler.jsonc`, diario a las 04:00 UTC), así que el
endpoint queda para invocaciones manuales o desde un cron externo.

## Deploy real (Cloudflare)

El Worker sirve la API y el build del SPA en un solo origen. El paso a paso
completo está en [`docs/deploy.md`](../../docs/deploy.md). Resumen:

```bash
# Desde la raíz: compila el SPA y despliega el Worker
npm run build
npm run deploy
```

Antes del primer deploy hay que crear los recursos y aplicar las migraciones
en remoto:

```bash
cd apps/workers
npx wrangler d1 create home-af-demo        # copia el database_id a wrangler.jsonc
npx wrangler r2 bucket create home-af-uploads-demo
npx wrangler secret put PURGE_SECRET       # token del endpoint interno de purga
npm run db:migrate:remote
npm run db:backfill:remote                 # recalcula *_norm si hay filas legacy
npm run db:seed:remote -- --password-stdin # opcional: admin remoto
# Los demos remotos necesitan API_URL:
# API_URL=https://home-af-workers.<sub>.workers.dev npm run db:seed:remote
```

## Notas de diseño

- **Listados separados por audiencia**: `GET /inmuebles/list` es público puro
  (solo publicados, sin importar la sesión) y `GET /inmuebles/list/all` requiere
  Bearer (todos los no borrados, para el dashboard). Así la página pública es
  inmune a contaminación por construcción: aunque un usuario con sesión válida
  visite el homepage, nunca verá inmuebles privados. El catálogo público usa
  `list` con filtros por query string; el dashboard usa `listAll`.
- El catálogo valida los filtros con el mismo `inmuebleSearchSchema` en
  backend (query params) y frontend (validateSearch de TanStack Router), con
  los rangos en centésimas (`precio00`/`area00`).
- **Borrado en dos fases**: los endpoints marcan `visibility='to_delete'`
  (ocultamiento inmediato en la UI) y la purga interna borra físicamente tras
  el periodo de gracia (7 días). Como las imágenes se comparten por id entre
  inmuebles, solo se marcan las que ningún inmueble vivo referencia.
- Los seeds y las migraciones son re-ejecutables: el admin se omite si ya
  existe y los inmuebles demo se actualizan por título.
