import { Hono } from "hono";
import { userRegistrationSchema, userLoginSchema } from "../shared";
import { mapIssues } from "../validation";
import {
    generateRefreshToken,
    hashPassword,
    signAccessToken,
    verifyPassword,
    REFRESH_TOKEN_TTL_MS,
} from "../auth";
import { requireAuth, type AppEnv } from "../middleware/auth";
import type { Env } from "../env";

const users = new Hono<AppEnv>();

type SessionUser = { id: number; role: string; username: string };

// Crea una sesión nueva (fila en user_sessions + access token) y devuelve
// ambos tokens. El frontend guarda los dos en localStorage.
async function createSession(env: Env, user: SessionUser): Promise<{ access_token: string; refresh_token: string }> {
    const refresh_token = generateRefreshToken();
    const expires_at = Date.now() + REFRESH_TOKEN_TTL_MS;
    await env.DB.prepare(
        "INSERT INTO user_sessions (user_id, token, status, expires_at) VALUES (?, ?, 'valid', ?)",
    )
        .bind(user.id, refresh_token, expires_at)
        .run();
    const access_token = await signAccessToken(env.JWT_SECRET, user.id, user.role, user.username);
    return { access_token, refresh_token };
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
// → { success, user_id, access_token, refresh_token } | { success: false, message }
users.post("/login", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = userLoginSchema.safeParse(body);
    if (!parsed.success) {
        return c.json({ success: false, message: "Datos inválidos." }, 400);
    }
    const { username, password } = parsed.data;

    const row = await c.env.DB.prepare(
        "SELECT id, role, username, password_hash FROM users WHERE username = ?",
    )
        .bind(username)
        .first<{ id: number; role: string; username: string; password_hash: string }>();

    if (row == null || !(await verifyPassword(password, row.password_hash))) {
        return c.json({ success: false, message: "Usuario o contraseña incorrectos." }, 401);
    }

    const { access_token, refresh_token } = await createSession(c.env, {
        id: row.id,
        role: row.role,
        username: row.username,
    });

    return c.json({ success: true, user_id: row.id, access_token, refresh_token });
});

// POST /api/v1/users/refresh  { refresh_token }
// Rota la sesión: invalida el refresh token actual y emite uno nuevo junto
// con un access token nuevo. El frontend guarda ambos.
users.post("/refresh", async (c) => {
    const body = await c.req.json().catch(() => null);
    const refresh_token = (body as { refresh_token?: unknown } | null)?.refresh_token;
    if (typeof refresh_token !== "string" || refresh_token.length === 0) {
        return c.json({ success: false, message: "Falta el refresh token." }, 400);
    }

    const session = await c.env.DB.prepare(
        `SELECT s.id AS session_id, s.status, s.expires_at,
                u.id AS user_id, u.role, u.username
         FROM user_sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token = ?`,
    )
        .bind(refresh_token)
        .first<{
            session_id: number;
            status: string;
            expires_at: number;
            user_id: number;
            role: string;
            username: string;
        }>();

    if (session == null || session.status !== "valid" || session.expires_at < Date.now()) {
        return c.json({ success: false, message: "Sesión inválida o expirada." }, 401);
    }

    await c.env.DB.prepare("UPDATE user_sessions SET status = 'invalid' WHERE id = ?")
        .bind(session.session_id)
        .run();

    const tokens = await createSession(c.env, {
        id: session.user_id,
        role: session.role,
        username: session.username,
    });

    return c.json({ success: true, ...tokens });
});

// POST /api/v1/users/ping  (Bearer)
// Solo valida el access token. Debe responder 401 cuando es inválido:
// el frontend usa ese status para disparar el refresh y reintentar.
users.post("/ping", requireAuth, async (c) => {
    const user = c.get("user");
    return c.json({ success: true, user_id: user?.sub });
});

// POST /api/v1/users/logout  (Bearer + { refresh_token })
// Marca la sesión como inválida para que el refresh token ya no sirva.
users.post("/logout", requireAuth, async (c) => {
    const user = c.get("user");
    const body = await c.req.json().catch(() => null);
    const refresh_token = (body as { refresh_token?: unknown } | null)?.refresh_token;
    if (typeof refresh_token === "string" && refresh_token.length > 0) {
        await c.env.DB.prepare(
            "UPDATE user_sessions SET status = 'invalid' WHERE token = ? AND user_id = ?",
        )
            .bind(refresh_token, user?.sub)
            .run();
    }
    return c.json({ success: true });
});

export default users;
