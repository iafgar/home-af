-- Renombra status → visibility y simplifica el modelo de visibilidad.
--
-- inmuebles: draft + private se fusionan en 'private'.
--   visibility ∈ ('public', 'private', 'to_delete')
-- uploads: 'private' era redundante y pasa a 'public'.
--   visibility ∈ ('public', 'to_delete')
--
-- SQLite no permite editar los CHECK constraints, así que se reconstruyen
-- ambas tablas (crear _new, copiar mapeando valores, drop + rename).
-- Se recrean también el índice de visibilidad y la FK a users.

CREATE TABLE inmuebles_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private', 'to_delete')),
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
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),

  -- búsqueda (migración 0003)
  search_norm TEXT NOT NULL DEFAULT '',
  estado_norm TEXT NOT NULL DEFAULT '',
  municipio_norm TEXT NOT NULL DEFAULT '',
  keywords TEXT NOT NULL DEFAULT '[]'
);

INSERT INTO inmuebles_new (
  id, user_id, visibility, tipo, contrato, publicacion,
  area00, precio00, estado, municipio, codigo_postal, asentamiento,
  tipo_asentamiento, num_exterior, num_interior,
  metros_construidos00, num_areas, num_recamaras, num_banos, num_cocheras, num_piscinas,
  regimen_propiedad, uso_suelo, metros_frente00, metros_fondo00,
  created_at, updated_at, search_norm, estado_norm, municipio_norm, keywords
)
SELECT
  id, user_id,
  CASE status WHEN 'draft' THEN 'private' ELSE status END,
  tipo, contrato, publicacion,
  area00, precio00, estado, municipio, codigo_postal, asentamiento,
  tipo_asentamiento, num_exterior, num_interior,
  metros_construidos00, num_areas, num_recamaras, num_banos, num_cocheras, num_piscinas,
  regimen_propiedad, uso_suelo, metros_frente00, metros_fondo00,
  created_at, updated_at, search_norm, estado_norm, municipio_norm, keywords
FROM inmuebles;

DROP TABLE inmuebles;
ALTER TABLE inmuebles_new RENAME TO inmuebles;
CREATE INDEX IF NOT EXISTS idx_inmuebles_visibility ON inmuebles(visibility);

CREATE TABLE uploads_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'to_delete')),
  mime_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  deleted_at INTEGER -- migración 0004
);

INSERT INTO uploads_new (id, user_id, visibility, mime_type, size, created_at, deleted_at)
SELECT
  id, user_id,
  CASE status WHEN 'private' THEN 'public' ELSE status END,
  mime_type, size, created_at, deleted_at
FROM uploads;

DROP TABLE uploads;
ALTER TABLE uploads_new RENAME TO uploads;
