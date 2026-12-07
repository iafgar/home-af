#!/usr/bin/env node
//
// Crea un usuario directamente en la D1 local o remota.
//
//   npm run db:create-user -- --username maria --email maria@example.com --password 'claveSegura1'
//   npm run db:create-user:remote -- --username admin2 --email admin2@example.com --role admin --password 'claveSegura1'
//
// No pasa por la API: el registro público siempre crea role='user' y cambiar
// el rol exige una sesión de admin. Escribir en D1 permite crear el primer
// admin sin tener el Worker desplegado.
//
// El hash debe ser idéntico al de src/auth.ts (PBKDF2-SHA256), porque el login
// lo verifica con verifyPassword(). Mantener ambos en sincronía.
import { execFileSync } from "node:child_process";
import { pbkdf2Sync, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_ROOT = resolve(__dirname, "../..");
const WRANGLER = join(APP_ROOT, "node_modules", ".bin", "wrangler");

// --- igual a src/auth.ts (no se puede importar TS desde aquí) ---
const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const KEY_BYTES = 32;

const MIN_PASSWORD_LENGTH = 8;
const ROLES = new Set(["user", "admin"]);

function usage() {
    console.log(`Crea un usuario en la D1 de home-af.

Uso:
  node scripts/db/create-user.mjs --username <usuario> --email <email> --password <contraseña> [opciones]
  node scripts/db/create-user.mjs --username <usuario> --email <email> --password-stdin [opciones]

Opciones:
  -u, --username <usuario>   Nombre de login (obligatorio)
  -e, --email <email>        Email (obligatorio)
  -p, --password <clave>     Contraseña (mínimo ${MIN_PASSWORD_LENGTH} caracteres)
      --password-stdin       Lee la contraseña de stdin (no queda en el historial)
  -r, --role <rol>           user (por defecto) o admin
      --remote               Escribe en la D1 remota (por defecto usa la local)
  -h, --help                 Muestra esta ayuda

Ejemplos:
  npm run db:create-user -- --username maria --email maria@example.com --password 'claveSegura1'
  npm run db:create-user -- --username maria --email maria@example.com --password-stdin
  npm run db:create-user:remote -- --username admin2 --email admin2@example.com --role admin --password 'claveSegura1'
`);
}

function fail(message, code = 1) {
    console.error(`Error: ${message}`);
    process.exit(code);
}

function sqlString(value) {
    return `'${String(value).replaceAll("'", "''")}'`;
}

function hashPassword(password) {
    const salt = randomBytes(SALT_BYTES);
    const hash = pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_BYTES, "sha256");
    return `pbkdf2$${PBKDF2_ITERATIONS}$${salt.toString("hex")}$${hash.toString("hex")}`;
}

function runWrangler(args) {
    try {
        return execFileSync(WRANGLER, args, {
            cwd: APP_ROOT,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
        });
    } catch (error) {
        const detail = (error.stderr || error.stdout || error.message || "").toString().trim();
        throw new Error(`wrangler falló: ${detail}`);
    }
}

function queryJson(scope, sql) {
    const output = runWrangler([
        "d1", "execute", "DB", scope, "--yes", "--json", "--command", sql,
    ]);
    const batches = JSON.parse(output);
    return batches.flatMap((batch) => batch.results ?? []);
}

async function readPasswordFromStdin() {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    return Buffer.concat(chunks).toString("utf8").replace(/\r?\n$/, "");
}

async function main() {
    let parsed;
    try {
        parsed = parseArgs({
            args: process.argv.slice(2),
            allowPositionals: false,
            strict: true,
            options: {
                username: { type: "string", short: "u" },
                email: { type: "string", short: "e" },
                password: { type: "string", short: "p" },
                "password-stdin": { type: "boolean", default: false },
                role: { type: "string", short: "r", default: "user" },
                remote: { type: "boolean", default: false },
                help: { type: "boolean", short: "h", default: false },
            },
        });
    } catch (error) {
        console.error(`Error: ${error.message}\n`);
        usage();
        process.exit(2);
    }

    const { values } = parsed;
    if (values.help) {
        usage();
        return;
    }

    if (!existsSync(WRANGLER)) {
        fail(`no se encontró wrangler en ${WRANGLER}. Ejecuta \`npm install\` en apps/workers.`);
    }

    const username = (values.username ?? "").trim();
    const email = (values.email ?? "").trim();
    const role = String(values.role ?? "user").toLowerCase();

    if (!username) fail("falta --username.");
    if (!email) fail("falta --email.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        fail(`el email "${email}" no tiene un formato válido.`);
    }
    if (!ROLES.has(role)) {
        fail(`rol inválido "${role}". Usa "user" o "admin".`);
    }
    if (values.password !== undefined && values["password-stdin"]) {
        fail("usa --password o --password-stdin, no ambos.");
    }

    let password = values.password;
    if (values["password-stdin"]) {
        password = await readPasswordFromStdin();
    }
    if (password === undefined) {
        fail("falta la contraseña: usa --password <clave> o --password-stdin.");
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
        fail(`la contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
    }

    const scope = values.remote ? "--remote" : "--local";
    const scopeLabel = values.remote ? "remota" : "local";

    let existing;
    try {
        existing = queryJson(
            scope,
            `SELECT id, username, email FROM users WHERE username = ${sqlString(username)} OR email = ${sqlString(email)} LIMIT 1`,
        )[0];
    } catch (error) {
        if (/no such table: users/i.test(error.message)) {
            const migrate = values.remote ? "npm run db:migrate:remote" : "npm run db:migrate";
            fail(`la tabla users no existe en la D1 ${scopeLabel}. Aplica las migraciones con \`${migrate}\`.`);
        }
        throw error;
    }

    if (existing != null) {
        const field = existing.username === username ? "username" : "email";
        fail(`ya existe un usuario con ese ${field} (id ${existing.id}).`);
    }

    const password_hash = hashPassword(password);

    try {
        runWrangler([
            "d1", "execute", "DB", scope, "--yes", "--command",
            `INSERT INTO users (role, username, email, password_hash) VALUES (` +
            `${sqlString(role)}, ${sqlString(username)}, ${sqlString(email)}, ${sqlString(password_hash)})`,
        ]);
    } catch (error) {
        if (/UNIQUE constraint failed/i.test(error.message)) {
            fail("el username o el email ya existen.");
        }
        throw error;
    }

    const created = queryJson(
        scope,
        `SELECT id, role, username, email FROM users WHERE username = ${sqlString(username)} LIMIT 1`,
    )[0];

    if (created == null) {
        fail("la inserción terminó pero no se pudo leer el usuario creado.");
    }

    console.log(`✔ Usuario creado en la D1 ${scopeLabel}.`);
    console.log(`  id:        ${created.id}`);
    console.log(`  username:  ${created.username}`);
    console.log(`  email:     ${created.email}`);
    console.log(`  role:      ${created.role}`);
}

main().catch((error) => {
    fail(error.message ?? String(error));
});
