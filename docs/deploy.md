# Despliegue en Cloudflare

`home-af` se despliega como **un único Worker**: sirve `/api/*` con Hono y el
resto con el build estático del SPA (`apps/react-desktop/dist`). Así el
frontend y la API comparten origen: las cookies HttpOnly viajan solas y no hay
que configurar CORS.

## 1. Instalar y compilar

Desde la raíz del repo:

```bash
npm install --prefix apps/react-desktop
npm install --prefix apps/workers
npm run build
```

Esto genera `apps/react-desktop/dist`, que es el directorio que Wrangler
publica como assets. El repo no usa workspaces de npm: cada app conserva sus
dependencias. El frontend incluye `bun.lock`; si preferís bun,
`bun install` dentro de `apps/react-desktop`.

## 2. Crear la base D1

```bash
cd apps/workers
npx wrangler login
npx wrangler d1 create home-af-demo
```

El nombre debe coincidir con `d1_databases[].database_name` en
`wrangler.jsonc`. Si usás otro nombre, cámbialo también en la configuración.

Wrangler imprime un `database_id`. Cópialo en `apps/workers/wrangler.jsonc`,
en el bloque `d1_databases`, sustituyendo el placeholder de ceros.

## 3. Crear el bucket R2

```bash
npx wrangler r2 bucket create home-af-uploads-demo
```

El nombre debe coincidir con `r2_buckets[].bucket_name` en `wrangler.jsonc`.

## 4. Aplicar las migraciones en remoto

Desde la raíz:

```bash
npm run db:migrate:remote
npm run db:backfill:remote
```

El backfill recalcula las columnas normalizadas de búsqueda (`search_norm`,
`estado_norm`, `municipio_norm`) de las filas existentes. Es idempotente; si la
base está recién creada no hace nada.

## 5. Configurar el secreto de purga

```bash
cd apps/workers
npx wrangler secret put PURGE_SECRET
```

Escribe un token largo. Sin él la API pública funciona, pero
`POST /api/v1/internal/purge` responde 401 y el cron diario no puede purgar.
No declares `PURGE_SECRET` en `vars`: Cloudflare no permite un var y un secret
con el mismo nombre. En local se lee de `.dev.vars` (ver paso 1 y notas).

Si el Worker todavía no existe y `secret put` no encuentra una versión
desplegada, ejecuta primero `npm run deploy` desde la raíz y repite el comando.

## 6. Seed opcional

El admin remoto (idempotente: si ya existe, no se modifica):

```bash
read -rs ADMIN_PASSWORD
printf %s "$ADMIN_PASSWORD" | npm run db:seed:remote -- --password-stdin
unset ADMIN_PASSWORD
```

Sin `--password-stdin` usa `admin1234`; cambiala después. También podés crear
el admin con tu propio email y rol:

```bash
read -rs ADMIN_PASSWORD
printf %s "$ADMIN_PASSWORD" | npm run db:create-user:remote -- \
  --username admin \
  --email admin@tudominio.com \
  --role admin \
  --password-stdin
unset ADMIN_PASSWORD
```

Los demos e imágenes (opcional) necesitan el Worker ya desplegado y el admin
creado. El script sube las fotos de `assets/real-state/` y crea ~10 inmuebles
públicos:

```bash
API_URL=https://home-af-workers.<tu-subdominio>.workers.dev npm run db:seed:demo
```

También podés hacer admin + demos en un solo paso:

```bash
API_URL=https://home-af-workers.<tu-subdominio>.workers.dev \
  npm run db:seed:remote -- --password-stdin
```

Es idempotente por título de inmueble (actualiza los existentes en lugar de
duplicarlos). No lo ejecutes si no querés contenido de demostración en
producción. Detalles de todos los comandos:
[`database.md`](database.md).

Uso completo y validaciones de usuarios: [`create-user.md`](create-user.md).

## 7. Desplegar

Desde la raíz:

```bash
npm run deploy
```

El script compila el SPA y ejecuta `wrangler deploy` en `apps/workers`. Al
terminar, Wrangler imprime la URL del tipo
`https://home-af-workers.<tu-subdominio>.workers.dev`.

## 8. Comprobar

Chequeos de solo lectura contra el Worker desplegado:

```bash
curl -I https://home-af-workers.<tu-subdominio>.workers.dev/
curl -I https://home-af-workers.<tu-subdominio>.workers.dev/dash/login
curl -s https://home-af-workers.<tu-subdominio>.workers.dev/api/v1/inmuebles/list
```

- `/` y `/dash/login` → `200` con HTML del SPA (fallback de TanStack Router).
- `/api/v1/inmuebles/list` → JSON `{"success":true,...}`.
- Cualquier `/api/v1/...` inexistente → `404` JSON.

El smoke test completo está pensado para local: crea usuarios, inmuebles y
uploads, y los purga al final. Con `wrangler dev` corriendo:

```bash
npm run dev:api
npm run test:smoke
```

## Actualizar la aplicación

```bash
npm run deploy
```

Si cambia el schema:

```bash
npm run db:migrate:remote
npm run deploy
```

Si cambia la lógica de normalización de búsqueda:

```bash
npm run db:backfill:remote
```

## Logs

```bash
cd apps/workers
npx wrangler tail
```

## Dominio propio

En el dashboard de Cloudflare, entra al Worker → **Settings → Triggers →
Custom Domains** y añade el dominio. Como el Worker sirve también el SPA, no
hace falta tocar nada más. Las cookies `Secure` exigen HTTPS, que el dominio
propio ya provee.

## Notas

- `wrangler` está fijado en `4.104.0` y `compatibility_date` en `2026-06-30`,
  la combinación estable en Linux (ver `apps/workers/README.md`).
- `assets.directory` apunta a `../react-desktop/dist`. Ejecuta `npm run build`
  antes de `wrangler deploy` (el script `npm run deploy` ya lo hace).
  `wrangler dev` también necesita que `dist` exista; si acabas de clonar el
  repo, ejecuta `npm run build` una vez.
- El Cron Trigger diario de las 04:00 UTC y el binding de R2 se conservan en
  cada deploy.
- La sesión vive en una cookie HttpOnly con `Path=/api/v1`; al compartir
  origen con el SPA no hay CORS ni cookies cruzadas.
- Para desarrollo local, copia el ejemplo de variables:
  `cp apps/workers/.dev.vars.example apps/workers/.dev.vars`.
- No hagas commit de `.dev.vars`.
