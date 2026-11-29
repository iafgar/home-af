# Búsqueda: camino de escala con FTS5

Estado actual: la búsqueda (`GET /api/v1/inmuebles/list` con filtros) usa
`LIKE` sobre **columnas normalizadas** (`search_norm`, `estado_norm`,
`municipio_norm` — minúsculas, sin diacríticos, ñ→n) que se recalculan en
cada escritura (`apps/workers/src/normalize.ts`). Esto es insensible a
acentos y mayúsculas, y suficiente para catálogos de cientos/miles de
inmuebles.

Este documento describe el siguiente paso **cuando el catálogo crece**
(decenas de miles de filas o búsquedas lentas): migrar el campo de texto
libre a **FTS5**, el índice de texto completo de SQLite (disponible en D1).

## Por qué FTS5

- Índice invertido por palabra: `MATCH` es mucho más rápido que
  `LIKE '%q%'`, que no puede usar índices B-tree.
- El tokenizer `unicode61` con `remove_diacritics 2` resuelve acentos y
  mayúsculas **nativamente**, sin columnas `*_norm` para el texto libre.
- Ranking de relevancia (`bm25`) para ordenar resultados.

## Cómo se vería

```sql
CREATE VIRTUAL TABLE inmuebles_fts USING fts5(
    titulo, descripcion, asentamiento, keywords,
    content='inmuebles',          -- tabla externa: el FTS no duplica datos
    tokenize='unicode61 remove_diacritics 2'
);
```

Con la variante `content=` la sincronización va por triggers (o escritura
doble desde `routes/inmuebles.ts`):

```sql
CREATE TRIGGER inmuebles_ai AFTER INSERT ON inmuebles BEGIN
    INSERT INTO inmuebles_fts(rowid, titulo, descripcion, asentamiento, keywords)
    VALUES (new.id, json_extract(new.publicacion,'$.titulo'),
            json_extract(new.publicacion,'$.descripcion'),
            new.asentamiento, new.keywords);
END;
-- y sus hermanos AU/AD para UPDATE/DELETE.
```

La búsqueda pasa de:

```sql
WHERE search_norm LIKE '%jardin%'
```

a algo como:

```sql
SELECT i.* FROM inmuebles_fts f
JOIN inmuebles i ON i.id = f.rowid
WHERE inmuebles_fts MATCH '"jardin"*' AND i.status = 'public'
ORDER BY bm25(inmuebles_fts)
```

## Consideraciones antes de saltar

1. **Verificar primero** que D1 tenga FTS5 habilitado (crea la tabla virtual
   en un sandbox y corre un `MATCH`). No hay garantía documentada de todas
   las extensiones en D1.
2. **Semántica por palabra**: `MATCH` indexa palabras completas; una
   subcadena a mitad de palabra (`"casa mo"` buscando "casa moderna")
   requiere el operador de prefijo `*` por palabra. El `LIKE` actual no
   tiene esa limitación — es un trade-off, no solo una mejora.
3. **Sanitizar el query**: la sintaxis de `MATCH` es un mini-lenguaje
   (comillas, OR, NEAR...). Hay que escapar/quotear el input del usuario
   antes de interpolarlo.
4. **`estado_norm`/`municipio_norm` se quedan**: los filtros explícitos de
   ubicación siguen siendo LIKE sobre columnas norm (no benefician del FTS
   y el LIKE basta para un filtro por estado).
5. **Backfill one-shot** al migrar: poblar el FTS con las filas existentes
   (mismo patrón de `apps/workers/scripts/backfill-norm.mjs`).

## Regla práctica

Mientras el listado público responda en decenas de milisegundos con LIKE,
no hay razón para migrar. Este archivo existe para que el día que llegue,
el diseño ya esté pensado.
