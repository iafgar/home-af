-- Schema inicial de home-af (D1 / SQLite)
-- Reconstruido a partir de los zod schemas de @home-af/ts-shared y las llamadas del frontend.

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL DEFAULT 'user',
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Sesiones de refresh tokens (userSessionSchema del frontend).
CREATE TABLE IF NOT EXISTS user_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'invalid')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(token);

-- Archivos subidos (uploadSchema del frontend). El contenido vive en R2 bajo la clave "uploads/<id>".
CREATE TABLE IF NOT EXISTS uploads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'public' CHECK (status IN ('public', 'private', 'to_delete')),
  mime_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Inmuebles (inmuebleSchema del frontend). Fila plana + publicacion como JSON.
-- Los campos con sufijo 00 son enteros en centésimas (precio00, area00, metros_*00).
CREATE TABLE IF NOT EXISTS inmuebles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'public', 'private', 'to_delete')),
  tipo TEXT NOT NULL CHECK (tipo IN ('casa', 'terreno', 'otro')),
  contrato TEXT NOT NULL CHECK (contrato IN ('venta', 'renta')),
  publicacion TEXT NOT NULL, -- JSON: { portada, titulo, descripcion, contacto, carrusel }

  area00 INTEGER NOT NULL,
  precio00 INTEGER NOT NULL,
  estado TEXT NOT NULL,
  municipio TEXT NOT NULL,
  codigo_postal TEXT NOT NULL,
  asentamiento TEXT NOT NULL,
  tipo_asentamiento TEXT NOT NULL,
  num_exterior TEXT NOT NULL,
  num_interior TEXT,

  -- datos casa
  metros_construidos00 INTEGER,
  num_areas INTEGER,
  num_recamaras INTEGER,
  num_banos INTEGER,
  num_cocheras INTEGER,
  num_piscinas INTEGER,

  -- datos terreno
  regimen_propiedad TEXT,
  uso_suelo TEXT,
  metros_frente00 INTEGER,
  metros_fondo00 INTEGER,

  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_inmuebles_status ON inmuebles(status);
