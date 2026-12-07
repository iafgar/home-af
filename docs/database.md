# Base de datos: migraciones, seeds y reset

Guía de los comandos de `apps/workers` para preparar la D1 local o remota.
Todos los scripts viven en `apps/workers/scripts/db/` y se ejecutan desde la
raíz del repo o desde `apps/workers`.

## Resumen

| Comando | Dónde | Qué hace |
| --- | --- | --- |
| `npm run db:migrate` | local | Aplica `apps/workers/migrations/` a la D1 local. |
| `npm run db:migrate:remote` | remoto | Aplica las migraciones a la D1 remota. |
| `npm run db:seed` | local | Crea el admin y carga los demos. Arranca/reutiliza `wrangler dev`. |
| `npm run db:seed:admin` | local | Solo crea el admin (idempotente). No arranca servidor. |
| `npm run db:seed:demo` | local/remoto | Solo imágenes + inmuebles demo contra una API ya corriendo. |
| `npm run db:seed:remote` | remoto | Crea el admin remoto; demos si se pasa `API_URL`/`--api-url`. |
| `npm run db:reset` | local | Borra `.wrangler`, migra y siembra desde cero. |
| `npm run db:backfill` | local | Recalcula `search_norm`, `estado_norm` y `municipio_norm`. |
| `npm run db:backfill:remote` | remoto | Ídem contra la D1 remota. |
| `npm run db:create-user` | local | Crea un usuario arbitrario con rol explícito. |
| `npm run db:create-user:remote` | remoto | Ídem contra la D1 remota. |

## Requisitos

- Node 24+ y las dependencias de `apps/workers` (`npm install`).
- Wrangler instalado como devDependency (`node_modules/.bin/wrangler`).
- Para el servidor local con assets, `apps/react-desktop/dist` debe existir:
  ```bash
  npm run build
  ```
- Para remoto, `npx wrangler login` y el `database_id` correcto en
  `apps/workers/wrangler.jsonc`.

## Flujo local desde cero

```bash
npm install --prefix apps/workers
npm run build          # solo si no existe apps/react-desktop/dist

npm run db:migrate
npm run db:seed        # admin + 10 inmuebles demo
npm run dev:api
```

`db:seed`:

1. Crea el admin si falta con `createUser({ ifExists: "skip" })`.
2. Comprueba si hay un servidor respondiendo en `:3000`.
   - Si responde, lo reutiliza y no lo detiene.
   - Si no, arranca `wrangler dev`, espera a que la API responda y lo detiene
     al terminar.
3. Ejecuta los demos contra la API.
4. No ejecuta el backfill: la API ya calcula las columnas normalizadas.

Si el puerto está ocupado por otro proceso, `db:seed` falla con un mensaje
claro. Usá `--kill` para reiniciar el servidor o `--port` para elegir otro.

## Admin

Valores por defecto:

| Campo | Valor |
| --- | --- |
| Usuario | `admin` |
| Email | `admin@home-af.local` |
| Contraseña | `admin1234` |
| Rol | `admin` |

- `db:seed:admin` crea el admin local sin arrancar servidor.
- `db:seed` hace lo mismo y además carga los demos.
- Si el admin ya existe, no se modifica. Para los demos tenés que pasar su
  contraseña real (`--admin-password` o `ADMIN_PASSWORD`); el seed no la
  cambia.
- Para otra contraseña:
  ```bash
  read -rs ADMIN_PASSWORD
  printf %s "$ADMIN_PASSWORD" | npm run db:seed:admin -- --password-stdin
  unset ADMIN_PASSWORD
  ```
- También se puede cambiar el usuario/email con `--admin-user` y
  `--admin-email`.
- Para un admin en producción con email propio, usá `db:create-user:remote`
  (ver [`create-user.md`](create-user.md)).

## Demos

`db:seed:demo` sube las fotos de `assets/real-state/`, las registra en R2/D1 y
crea/actualiza ~10 inmuebles públicos (casas y terrenos). Es idempotente por
título: no duplica.

Opciones y variables de entorno:

| Flag | Variable | Default |
| --- | --- | --- |
| `--api-url` | `API_URL` | `http://127.0.0.1:3000` |
| `--admin-user` | `ADMIN_USER` | `admin` |
| `--admin-password` | `ADMIN_PASSWORD` | `admin1234` |
| `--images-dir` | `IMAGES_DIR` | `assets/real-state` |

Los flags tienen prioridad sobre el entorno. El manifiesto de uploads se guarda
en `.wrangler/seed-images.<host>.json` (un archivo por API) para no mezclar IDs
entre local y remoto.

Ejemplos:

```bash
# Contra el dev server local
npm run dev:api
npm run db:seed:demo

# Contra el Worker desplegado
API_URL=https://home-af-workers.<sub>.workers.dev \
  ADMIN_USER=admin \
  ADMIN_PASSWORD='...' \
  npm run db:seed:demo
```

## Seed remoto

`db:seed:remote` crea el admin en la D1 remota. Si además se pasa `API_URL` o
`--api-url`, ejecuta los demos contra esa URL:

```bash
# Solo admin
read -rs ADMIN_PASSWORD
printf %s "$ADMIN_PASSWORD" | npm run db:seed:remote -- --password-stdin
unset ADMIN_PASSWORD

# Admin + demos
API_URL=https://home-af-workers.<sub>.workers.dev \
  npm run db:seed:remote -- --password-stdin
```

Si no se pasa contraseña, usa `admin1234` y muestra una advertencia. En un
entorno real conviene pasar `--password-stdin` y cambiar la contraseña después.

## Reset local

```bash
npm run db:reset                 # pide confirmación
npm run db:reset -- --yes        # sin confirmación
npm run db:reset -- --yes --no-demo
npm run db:reset -- --yes --kill # si hay un servidor en :3000
```

Borra `.wrangler/` (D1 local, R2 local y manifiesto de imágenes), aplica todas
las migraciones y ejecuta el seed local. **No toca** la D1 ni el R2 remotos.

## Backfill

`db:backfill` y `db:backfill:remote` recalculan las columnas normalizadas de
búsqueda. Solo son necesarios para filas creadas antes de la migración 0003 o
si se modificaron datos por fuera de la API. El seed ya no lo ejecuta.

```bash
npm run db:migrate:remote
npm run db:backfill:remote
```

## Usuarios

`db:create-user` crea usuarios con rol `user` o `admin`, valida email y
contraseña, y falla si el usuario/email ya existen. Con `--if-exists skip` no
falla y no modifica nada.

Detalles, ejemplos y troubleshooting: [`create-user.md`](create-user.md).

## Problemas frecuentes

| Síntoma | Causa / solución |
| --- | --- |
| `no existe apps/react-desktop/dist` | Ejecutá `npm run build`. |
| `el puerto 3000 está ocupado` | Pará el servidor, usá `--kill` o `--port`. |
| `la tabla users no existe` | Ejecutá `npm run db:migrate` (o `:remote`). |
| El login de los demos falla | `ADMIN_PASSWORD`/`--admin-password` no coincide con el admin real. |
| `wrangler falló: ... authentication` | `npx wrangler login` en `apps/workers`. |
| Los demos no se actualizan | Revisá que `API_URL` apunte a la base correcta; el manifiesto es por host. |
