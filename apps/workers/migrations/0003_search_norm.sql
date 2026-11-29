-- Búsqueda insensible a acentos/mayúsculas + keywords manuales.
--
-- search_norm: concatenación normalizada (minúsculas, sin diacríticos, ñ→n)
-- de titulo + descripcion + asentamiento + keywords. Se recalcula en cada
-- POST/PUT desde routes/inmuebles.ts; nunca se edita directamente.
-- estado_norm / municipio_norm: copias normalizadas para los filtros
-- explícitos de ubicación del buscador.
-- keywords: array JSON de palabras clave que el usuario define en el form;
-- se absorben en search_norm.
--
-- D1 no puede ejecutar JS dentro de SQL: las filas existentes se llenan con
-- scripts/backfill-norm.mjs (correr tras aplicar esta migración).

ALTER TABLE inmuebles ADD COLUMN search_norm TEXT NOT NULL DEFAULT '';
ALTER TABLE inmuebles ADD COLUMN estado_norm TEXT NOT NULL DEFAULT '';
ALTER TABLE inmuebles ADD COLUMN municipio_norm TEXT NOT NULL DEFAULT '';
ALTER TABLE inmuebles ADD COLUMN keywords TEXT NOT NULL DEFAULT '[]';
