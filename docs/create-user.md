# Crear usuarios desde la CLI

El script `apps/workers/scripts/db/create-user.mjs` crea usuarios directamente
en D1, sin pasar por la API. Sirve para el primer administrador, para dar de
alta usuarios reales sin usar el registro público o para sembrar entornos de
prueba.

```text
apps/workers/scripts/db/create-user.mjs
```

Escribe en la D1 **local** por defecto y en la **remota** con `--remote`. No
necesita tener el Worker desplegado ni corriendo; solo Wrangler instalado y,
para remoto, una sesión válida (`npx wrangler login`).

## Uso rápido

```bash
# Usuario normal en la D1 local (rol "user" por defecto)
npm run db:create-user -- --username maria --email maria@example.com --password 'claveSegura1'

# Administrador en la D1 de producción
npm run db:create-user:remote -- \
  --username admin2 \
  --email admin2@example.com \
  --role admin \
  --password 'claveSegura1'
```

También se puede invocar el script directamente:

```bash
node apps/workers/scripts/db/create-user.mjs \
  --username maria --email maria@example.com --password 'claveSegura1'
```

## Opciones

| Opción | Descripción |
| --- | --- |
| `-u, --username <usuario>` | Nombre de login. Obligatorio y único. |
| `-e, --email <email>` | Email. Obligatorio y único. |
| `-p, --password <clave>` | Contraseña de al menos 8 caracteres. |
| `--password-stdin` | Lee la contraseña de stdin. |
| `-r, --role <rol>` | `user` (por defecto) o `admin`. |
| `--if-exists <modo>` | `error` (por defecto) o `skip`: no falla si ya existe. |
| `--remote` | Usa la D1 remota. Sin este flag, la local. |
| `-h, --help` | Muestra la ayuda. |

Para el admin por defecto (`admin` / `admin1234`) usá `npm run db:seed:admin`;
no hace falta pasar todos los flags. Ver [`database.md`](database.md).

## Contraseña sin dejarla en el historial

`--password` es cómodo, pero la clave queda en el historial del shell y puede
verse en `ps`. Para evitarlo:

```bash
read -rs HOME_AF_PASSWORD
printf %s "$HOME_AF_PASSWORD" | npm run db:create-user -- \
  --username maria \
  --email maria@example.com \
  --password-stdin
```

`read -rs` no muestra lo que escribes. Al terminar, limpia la variable:

```bash
unset HOME_AF_PASSWORD
```

## Validaciones

- `username` y `email` no pueden estar vacíos.
- El email debe tener un formato válido.
- La contraseña debe tener al menos 8 caracteres (la misma regla que el
  cambio de contraseña de la aplicación).
- El rol debe ser `user` o `admin`.
- Si ya existe un usuario con ese `username` o `email`, el script termina con
  error y **no modifica nada**. Con `--if-exists skip` lo omite y termina
  correctamente (es lo que usa el seed).

## Qué hace por dentro

1. Comprueba duplicados con una consulta a `users`.
2. Genera el hash con **PBKDF2-SHA256, 100.000 iteraciones, salt de 16 bytes y
   clave de 32 bytes**, en el formato `pbkdf2$iteraciones$salt$hash` que espera
   `src/auth.ts`.
3. Inserta `role`, `username`, `email` y `password_hash`.
4. Muestra el `id`, `username`, `email` y `role` creados. Nunca imprime la
   contraseña ni el hash.

## Requisitos

- Dependencias instaladas en `apps/workers` (el script usa el `wrangler` local):
  ```bash
  npm install --prefix apps/workers
  ```
- Para local, migraciones aplicadas:
  ```bash
  npm run db:migrate
  ```
- Para remoto, D1 creada, `database_id` configurado, migraciones remotas
  aplicadas y sesión de Wrangler:
  ```bash
  cd apps/workers
  npx wrangler login
  npx wrangler d1 create home-af-demo   # solo la primera vez
  npm run db:migrate:remote
  ```

## Comprobar el resultado

Listar usuarios (sin datos sensibles):

```bash
cd apps/workers
npx wrangler d1 execute DB --local --command \
  "SELECT id, role, username, email FROM users ORDER BY id"
```

Para la remota, añade `--remote`. También puedes iniciar sesión en la
aplicación con el usuario y la contraseña recién creados.

## Solución de problemas

| Mensaje | Causa / solución |
| --- | --- |
| `no se encontró wrangler` | Ejecuta `npm install` en `apps/workers`. |
| `ya existe un usuario con ese username/email` | Elegí otro usuario/email o usá `--if-exists skip`; el script no actualiza usuarios existentes. |
| `wrangler falló: ... authentication` | Ejecuta `npx wrangler login` en `apps/workers`. |
| `wrangler falló: ... database ... not found` | Crea la D1 y copia el `database_id` en `wrangler.jsonc`. |
| `la contraseña debe tener al menos 8 caracteres` | Usa una clave más larga. |
| `rol inválido` | Usa `--role user` o `--role admin`. |

## Seguridad

- El script tiene el mismo poder que un acceso directo a la base: puede crear
  administradores. Trátalo como una herramienta de operador, no de usuario
  final.
- No compartas contraseñas por argumentos en entornos compartidos; prefiere
  `--password-stdin`.
- Nunca hagas commit de contraseñas ni de `.dev.vars`.
