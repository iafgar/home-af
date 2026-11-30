-- Purga física en dos fases.
--
-- uploads.deleted_at: momento (unixepoch) en que la fila se marcó to_delete.
-- Lo usan los endpoints de borrado/edición de inmuebles y la purga interna
-- para respetar el periodo de gracia (PURGE_GRACE_SECONDS, 7 días por
-- defecto). NULL = nunca se marcó para borrar.
--
-- Los inmuebles no necesitan columna nueva: al marcarlos se actualiza
-- updated_at y la purga usa esa fecha para la gracia.

ALTER TABLE uploads ADD COLUMN deleted_at INTEGER;
