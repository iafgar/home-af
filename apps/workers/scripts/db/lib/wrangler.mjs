// Utilidades compartidas para hablar con Wrangler/D1 desde los scripts.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// scripts/db/lib → apps/workers
export const APP_ROOT = resolve(__dirname, "../../..");
export const REPO_ROOT = resolve(APP_ROOT, "../..");
export const WRANGLER = join(APP_ROOT, "node_modules", ".bin", "wrangler");

export function assertWrangler() {
    if (!existsSync(WRANGLER)) {
        throw new Error(`no se encontró wrangler en ${WRANGLER}. Ejecuta \`npm install\` en apps/workers.`);
    }
}

// Ejecuta wrangler con cwd apps/workers. Por defecto captura stdout/stderr;
// con `inherit: true` deja que Wrangler imprima directamente (migraciones).
export function runWrangler(args, { inherit = false } = {}) {
    assertWrangler();
    try {
        return execFileSync(WRANGLER, args, {
            cwd: APP_ROOT,
            encoding: "utf8",
            // stdin ignorado: así Wrangler usa el fallback "yes" en las
            // confirmaciones y no se queda esperando en scripts.
            stdio: inherit ? ["ignore", "inherit", "inherit"] : ["ignore", "pipe", "pipe"],
        });
    } catch (error) {
        const detail = (error.stderr || error.stdout || error.message || "").toString().trim();
        throw new Error(`wrangler falló: ${detail}`);
    }
}

export function scopeFromRemote(remote) {
    return remote ? "--remote" : "--local";
}

export function queryJson(scope, sql) {
    const output = runWrangler([
        "d1", "execute", "DB", scope, "--yes", "--json", "--command", sql,
    ]);
    const batches = JSON.parse(output);
    return batches.flatMap((batch) => batch.results ?? []);
}

export function sqlString(value) {
    return `'${String(value).replaceAll("'", "''")}'`;
}

export function runMigrations({ remote = false } = {}) {
    const scope = scopeFromRemote(remote);
    return runWrangler(["d1", "migrations", "apply", "DB", scope], { inherit: true });
}
