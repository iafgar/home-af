#!/usr/bin/env node
// Backfill one-shot de las columnas *_norm (migración 0003).
//
// D1 no puede ejecutar JS dentro de SQL, así que este script lee todas las
// filas, normaliza en JS y aplica los UPDATE en un solo batch. La lógica de
// normalización es la MISMA que src/normalize.ts — mantener en sincronía.
//
// Uso:
//   npm run db:backfill            # D1 local
//   npm run db:backfill:remote     # D1 remota (deploy real)
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { queryJson, runWrangler, scopeFromRemote, sqlString } from "./lib/wrangler.mjs";

const remote = process.argv.includes("--remote");
const scope = scopeFromRemote(remote);

// --- igual a src/normalize.ts (no se puede importar TS desde aquí) ---
function normalizarTexto(texto) {
    return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

// 1. Leer todas las filas
console.log(`Leyendo inmuebles de la D1 (${remote ? "remota" : "local"})...`);
const rows = queryJson(
    scope,
    "SELECT id, publicacion, estado, municipio, asentamiento, keywords FROM inmuebles",
);
console.log(`Filas encontradas: ${rows.length}`);

if (rows.length === 0) {
    console.log("Nada que backfill-ear.");
    process.exit(0);
}

// 2. Normalizar en JS
const updates = [];
for (const row of rows) {
    let titulo = "";
    let descripcion = "";
    try {
        const pub = JSON.parse(row.publicacion ?? "{}");
        titulo = pub.titulo ?? "";
        descripcion = pub.descripcion ?? "";
    } catch { /* publicacion corrupta: se ignora su texto */ }

    let keywords = [];
    try {
        keywords = JSON.parse(row.keywords || "[]");
    } catch { /* keywords corruptas: se ignoran */ }

    const search_norm = normalizarTexto(
        `${titulo} ${descripcion} ${row.asentamiento ?? ""} ${keywords.join(" ")}`,
    );
    const estado_norm = normalizarTexto(row.estado ?? "");
    const municipio_norm = normalizarTexto(row.municipio ?? "");

    updates.push(
        `UPDATE inmuebles SET ` +
        `search_norm = ${sqlString(search_norm)}, ` +
        `estado_norm = ${sqlString(estado_norm)}, ` +
        `municipio_norm = ${sqlString(municipio_norm)} ` +
        `WHERE id = ${Number(row.id)};`,
    );
}

// 3. Aplicar en un solo batch
const dir = mkdtempSync(join(tmpdir(), "backfill-norm-"));
const file = join(dir, "updates.sql");
writeFileSync(file, updates.join("\n"), "utf8");
try {
    console.log(`Aplicando ${updates.length} UPDATE(s)...`);
    runWrangler(["d1", "execute", "DB", scope, "--file", file], { inherit: true });
    console.log("Listo: columnas *_norm actualizadas.");
} finally {
    rmSync(dir, { recursive: true, force: true });
}
