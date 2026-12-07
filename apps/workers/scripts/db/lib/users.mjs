// Creación de usuarios compartida por `create-user` y `seed`.
//
// El hash debe ser idéntico al de src/auth.ts (PBKDF2-SHA256), porque el login
// lo verifica con verifyPassword(). Mantener ambos en sincronía.
import { pbkdf2Sync, randomBytes } from "node:crypto";
import { queryJson, runWrangler, scopeFromRemote, sqlString } from "./wrangler.mjs";

const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const KEY_BYTES = 32;

export const MIN_PASSWORD_LENGTH = 8;
export const ROLES = new Set(["user", "admin"]);

export const DEFAULT_ADMIN = {
    username: "admin",
    email: "admin@home-af.local",
    password: "admin1234",
    role: "admin",
};

export function hashPassword(password) {
    const salt = randomBytes(SALT_BYTES);
    const hash = pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_BYTES, "sha256");
    return `pbkdf2$${PBKDF2_ITERATIONS}$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function validateUser({ username, email, password, role = "user" }) {
    const input = {
        username: (username ?? "").trim(),
        email: (email ?? "").trim(),
        password,
        role: String(role ?? "user").toLowerCase(),
    };

    if (!input.username) throw new Error("falta el nombre de usuario.");
    if (!input.email) throw new Error("falta el email.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
        throw new Error(`el email "${input.email}" no tiene un formato válido.`);
    }
    if (!ROLES.has(input.role)) {
        throw new Error(`rol inválido "${input.role}". Usa "user" o "admin".`);
    }
    if (typeof input.password !== "string" || input.password.length === 0) {
        throw new Error("falta la contraseña.");
    }
    if (input.password.length < MIN_PASSWORD_LENGTH) {
        throw new Error(`la contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
    }

    return input;
}

// Crea un usuario en la D1 local o remota.
//   ifExists: "error" (por defecto) o "skip" (idempotente, para el seed).
export function createUser({
    username,
    email,
    password,
    role = "user",
    remote = false,
    ifExists = "error",
}) {
    if (ifExists !== "error" && ifExists !== "skip") {
        throw new Error(`--if-exists inválido "${ifExists}". Usa "error" o "skip".`);
    }

    const input = validateUser({ username, email, password, role });
    const scope = scopeFromRemote(remote);
    const scopeLabel = remote ? "remota" : "local";

    let existing;
    try {
        existing = queryJson(
            scope,
            `SELECT id, role, username, email FROM users ` +
            `WHERE username = ${sqlString(input.username)} OR email = ${sqlString(input.email)} LIMIT 1`,
        )[0];
    } catch (error) {
        if (/no such table: users/i.test(error.message)) {
            const migrate = remote ? "npm run db:migrate:remote" : "npm run db:migrate";
            throw new Error(
                `la tabla users no existe en la D1 ${scopeLabel}. ` +
                `Aplica las migraciones con \`${migrate}\`.`,
            );
        }
        throw error;
    }

    if (existing != null) {
        if (ifExists === "skip") return { created: false, user: existing };
        const field = existing.username === input.username ? "username" : "email";
        throw new Error(`ya existe un usuario con ese ${field} (id ${existing.id}).`);
    }

    const password_hash = hashPassword(input.password);

    try {
        runWrangler([
            "d1", "execute", "DB", scope, "--yes", "--command",
            `INSERT INTO users (role, username, email, password_hash) VALUES (` +
            `${sqlString(input.role)}, ${sqlString(input.username)}, ` +
            `${sqlString(input.email)}, ${sqlString(password_hash)})`,
        ]);
    } catch (error) {
        if (/UNIQUE constraint failed/i.test(error.message)) {
            throw new Error("el username o el email ya existen.");
        }
        throw error;
    }

    const created = queryJson(
        scope,
        `SELECT id, role, username, email FROM users ` +
        `WHERE username = ${sqlString(input.username)} LIMIT 1`,
    )[0];

    if (created == null) {
        throw new Error("la inserción terminó pero no se pudo leer el usuario creado.");
    }

    return { created: true, user: created };
}
