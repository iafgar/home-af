import type { Context } from "hono";
import { Hono } from "hono";
import {
    userRegistrationSchema,
    userLoginSchema,
    userChangeEmailSchema,
    userChangePasswordSchema,
} from "../shared";
import { mapIssues } from "../validation";
import {
    generateSessionToken,
    hashPassword,
    hashSessionToken,
    verifyPassword,
    SESSION_TTL_S,
} from "../auth";
import { clearSessionCookie, readSessionToken, setSessionCookie } from "../cookies";
import { requireAuth, type AppEnv } from "../middleware/auth";

const users = new Hono<AppEnv>();

// Crea una sesión nueva (fila en user_sessions) y devuelve el token opaco.
// El caller lo deja en la cookie HttpOnly. En la base solo se guarda el hash.
async function createSession(c: Context<AppEnv>, userId: number): Promise<string> {
    const token = generateSessionToken();
    const token_hash = await hashSessionToken(token);
    const now = Math.floor(Date.now() / 1000);
    const user_agent = c.req.header("user-agent") ?? null;
    const ip = c.req.header("cf-connecting-ip") ?? c.req.header("x-forwarded-for") ?? null;

    await c.env.DB.prepare(
        `INSERT INTO user_sessions
            (user_id, token_hash, status, user_agent, ip, created_at, last_used_at, expires_at)
         VALUES (?, ?, 'valid', ?, ?, ?, ?, ?)`,
    )
        .bind(userId, token_hash, user_agent, ip, now, now, now + SESSION_TTL_S)
        .run();

    return token;
}

// POST /api/v1/users/register  { username, email, password }
users.post("/register", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = userRegistrationSchema.safeParse(body);
    if (!parsed.success) {
        return c.json(
            { success: false, message: "Datos de registro inválidos.", errors: mapIssues(parsed.error) },
            400,
        );
    }
    const { username, email, password } = parsed.data;

    const existing = await c.env.DB.prepare(
        "SELECT id FROM users WHERE username = ? OR email = ?",
    )
        .bind(username, email)
        .first();
    if (existing != null) {
        return c.json(
            { success: false, message: "El usuario o email ya está registrado." },
            409,
        );
    }

    const password_hash = await hashPassword(password);
    const result = await c.env.DB.prepare(
        "INSERT INTO users (role, username, email, password_hash) VALUES ('user', ?, ?, ?)",
    )
        .bind(username, email, password_hash)
        .run();

    return c.json({ success: true, user_id: result.meta.last_row_id }, 201);
});

// POST /api/v1/users/login  { username, password }
// → { success, user_id } (el token de sesión se setea como cookie HttpOnly)
users.post("/login", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = userLoginSchema.safeParse(body);
    if (!parsed.success) {
        return c.json({ success: false, message: "Datos inválidos." }, 400);
    }
    const { username, password } = parsed.data;

    const row = await c.env.DB.prepare(
        "SELECT id, password_hash FROM users WHERE username = ?",
    )
        .bind(username)
        .first<{ id: number; password_hash: string }>();

    if (row == null || !(await verifyPassword(password, row.password_hash))) {
        return c.json({ success: false, message: "Usuario o contraseña incorrectos." }, 401);
    }

    const token = await createSession(c, row.id);

    setSessionCookie(c, token);

    // El token no viaja en el body: vive en una cookie HttpOnly.
    return c.json({ success: true, user_id: row.id });
});

// POST /api/v1/users/logout  (cookie)
// Invalida la sesión y borra la cookie. No exige sesión válida: aunque ya
// haya sido revocada o expirada, el logout siempre termina limpio.
users.post("/logout", async (c) => {
    const token = readSessionToken(c);
    if (token != null) {
        const token_hash = await hashSessionToken(token);
        await c.env.DB.prepare(
            "UPDATE user_sessions SET status = 'invalid' WHERE token_hash = ?",
        )
            .bind(token_hash)
            .run();
    }
    clearSessionCookie(c);
    return c.json({ success: true });
});

// GET /api/v1/users/me  (cookie)
// Perfil del usuario autenticado. El frontend lo usa para conocer el rol
// (p.ej. mostrar u ocultar el panel de usuarios) y para la página de cuenta.
users.get("/me", requireAuth, async (c) => {
    const user = c.get("user");
    const row = await c.env.DB.prepare(
        "SELECT id, role, username, email, created_at FROM users WHERE id = ?",
    )
        .bind(user?.sub)
        .first();
    if (row == null) {
        return c.json({ success: false, message: "Usuario no encontrado." }, 404);
    }
    return c.json({ success: true, user: row });
});

// PUT /api/v1/users/me/email  (cookie + { email, current_password })
// Pide la contraseña actual y valida que el email no esté en uso.
users.put("/me/email", requireAuth, async (c) => {
    const user = c.get("user");
    const body = await c.req.json().catch(() => null);
    const parsed = userChangeEmailSchema.safeParse(body);
    if (!parsed.success) {
        return c.json(
            { success: false, message: "Datos inválidos.", errors: mapIssues(parsed.error) },
            400,
        );
    }
    const { email, current_password } = parsed.data;

    const row = await c.env.DB.prepare("SELECT password_hash FROM users WHERE id = ?")
        .bind(user?.sub)
        .first<{ password_hash: string }>();
    if (row == null) {
        return c.json({ success: false, message: "Usuario no encontrado." }, 404);
    }
    if (!(await verifyPassword(current_password, row.password_hash))) {
        return c.json({ success: false, message: "La contraseña actual es incorrecta." }, 400);
    }

    const existing = await c.env.DB.prepare(
        "SELECT id FROM users WHERE email = ? AND id <> ?",
    )
        .bind(email, user?.sub)
        .first();
    if (existing != null) {
        return c.json({ success: false, message: "El email ya está en uso." }, 409);
    }

    await c.env.DB.prepare("UPDATE users SET email = ? WHERE id = ?")
        .bind(email, user?.sub)
        .run();

    return c.json({ success: true });
});

// PUT /api/v1/users/me/password  (cookie + { current_password, new_password })
// Verifica la contraseña actual e invalida las demás sesiones (la actual se
// identifica por sid y se conserva).
users.put("/me/password", requireAuth, async (c) => {
    const user = c.get("user");
    const body = await c.req.json().catch(() => null);
    const parsed = userChangePasswordSchema.safeParse(body);
    if (!parsed.success) {
        return c.json(
            { success: false, message: "Datos inválidos.", errors: mapIssues(parsed.error) },
            400,
        );
    }
    const { current_password, new_password } = parsed.data;

    const row = await c.env.DB.prepare("SELECT password_hash FROM users WHERE id = ?")
        .bind(user?.sub)
        .first<{ password_hash: string }>();
    if (row == null) {
        return c.json({ success: false, message: "Usuario no encontrado." }, 404);
    }
    if (!(await verifyPassword(current_password, row.password_hash))) {
        return c.json({ success: false, message: "La contraseña actual es incorrecta." }, 400);
    }

    const password_hash = await hashPassword(new_password);
    await c.env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?")
        .bind(password_hash, user?.sub)
        .run();

    // Cierra las demás sesiones para que un cambio de contraseña expulse a
    // cualquier otra sesión abierta.
    await c.env.DB.prepare(
        "UPDATE user_sessions SET status = 'invalid' WHERE user_id = ? AND id <> ? AND status = 'valid'",
    )
        .bind(user?.sub, user?.sid)
        .run();

    return c.json({ success: true });
});

// GET /api/v1/users/me/sessions  (cookie)
// Lista las sesiones válidas del usuario. Nunca se devuelve el token; solo
// metadatos. `current` marca la sesión de la cookie en uso.
users.get("/me/sessions", requireAuth, async (c) => {
    const user = c.get("user");
    const now = Math.floor(Date.now() / 1000);
    const rows = await c.env.DB.prepare(
        `SELECT id, user_agent, created_at, last_used_at, expires_at
         FROM user_sessions
         WHERE user_id = ? AND status = 'valid' AND expires_at > ?
         ORDER BY last_used_at DESC, id DESC`,
    )
        .bind(user?.sub, now)
        .all<{
            id: number;
            user_agent: string | null;
            created_at: number;
            last_used_at: number;
            expires_at: number;
        }>();

    const sessions = rows.results.map(({ id, user_agent, created_at, last_used_at, expires_at }) => ({
        id,
        user_agent,
        created_at,
        last_used_at,
        expires_at,
        current: id === user?.sid,
    }));

    return c.json({ success: true, sessions });
});

// DELETE /api/v1/users/me/sessions/:id  (cookie)
// Cierra una sesión puntual (solo si pertenece al usuario autenticado). Si
// se cierra la sesión actual, además se borra la cookie.
users.delete("/me/sessions/:id", requireAuth, async (c) => {
    const user = c.get("user");
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) {
        return c.json({ success: false, message: "Sesión inválida." }, 400);
    }
    await c.env.DB.prepare(
        "UPDATE user_sessions SET status = 'invalid' WHERE id = ? AND user_id = ?",
    )
        .bind(id, user?.sub)
        .run();

    if (id === user?.sid) {
        clearSessionCookie(c);
    }
    return c.json({ success: true });
});

// POST /api/v1/users/logout-all  (cookie)
// Cierra todas las sesiones excepto la actual.
users.post("/logout-all", requireAuth, async (c) => {
    const user = c.get("user");
    await c.env.DB.prepare(
        "UPDATE user_sessions SET status = 'invalid' WHERE user_id = ? AND id <> ? AND status = 'valid'",
    )
        .bind(user?.sub, user?.sid)
        .run();
    return c.json({ success: true });
});

export default users;
