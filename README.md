# home-af

Sitio y dashboard de Home Asesores Inmobiliarios: SPA en React + TanStack
Router (`apps/react-desktop`) y API en Cloudflare Workers + Hono + D1 + R2
(`apps/workers`).

## Desarrollo

```bash
npm install --prefix apps/react-desktop
npm install --prefix apps/workers

npm run dev:api   # API en http://localhost:3000
npm run dev:web   # Vite con proxy de /api
```

Guía del backend, API y modelo de datos: [`apps/workers/README.md`](apps/workers/README.md).

## Base de datos

Migraciones, seed y reset local:

```bash
npm run db:migrate
npm run db:seed
npm run db:reset -- --yes   # destructivo: borra D1 y R2 locales
```

Guía completa: [`docs/database.md`](docs/database.md).

## Usuarios

El admin por defecto (`admin` / `admin1234`) se crea con:

```bash
npm run db:seed:admin
```

Para crear otros usuarios (incluido un admin con otra contraseña) sin pasar
por el registro público:

```bash
npm run db:create-user -- --username maria --email maria@example.com --password 'claveSegura1'
```

Uso completo: [`docs/create-user.md`](docs/create-user.md).

## Deploy

El Worker publica la API y el build del SPA en un solo origen. El paso a paso
está en [`docs/deploy.md`](docs/deploy.md).

```bash
npm run build
npm run deploy
```
