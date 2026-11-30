import type { Context, Next } from "hono";
import type { Env } from "../env";
import { hashSessionToken, SESSION_TTL_S } from "../auth";
import { readSessionToken } from "../cookies";

export type AuthUser = {
    sub: number; // user_id
    role: string;
    username: string;
    sid: number; // id de user_sessions
};

export type AppEnv = {
    Bindings: Env;
    Variables: {
        user?: AuthUser;
    };
};

// Renueva last_used_at/expires_at como mucho una vez por hora para no
// escribir en D1 en cada petición.
const LAST_USED_THROTTLE_S = 60 * 60;

// El token de sesión va en la cookie HttpOnly `session_token`. Cada petición
// autenticada consulta la fila: si la sesión fue revocada o expiró, no entra.
async function getUser(c: Context<AppEnv>): Promise<AuthUser | null> {
    const token = readSessionToken(c);
    if (token == null) return null;

    const token_hash = await hashSessionToken(token);
    const now = Math.floor(Date.now() / 1000);

    const row = await c.env.DB.prepare(
        `SELECT s.id AS sid, s.last_used_at,
                u.id AS user_id, u.role, u.username
         FROM user_sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.status = 'valid' AND s.expires_at > ?`,
    )
        .bind(token_hash, now)
        .first<{
            sid: number;
            last_used_at: number;
            user_id: number;
            role: string;
            username: string;
        }>();

    if (row == null) return null;

    if (now - row.last_used_at >= LAST_USED_THROTTLE_S) {
        await c.env.DB.prepare(
            "UPDATE user_sessions SET last_used_at = ?, expires_at = ? WHERE id = ? AND status = 'valid'",
        )
            .bind(now, now + SESSION_TTL_S, row.sid)
            .run();
    }

    return {
        sub: row.user_id,
        role: row.role,
        username: row.username,
        sid: row.sid,
    };
}

// Requiere una sesión válida. Responde 401 si falta la cookie, la sesión fue
// revocada/expiró o el usuario ya no existe. El frontend usa ese 401 para
// limpiar su estado y volver a login.
export async function requireAuth(c: Context<AppEnv>, next: Next) {
    const user = await getUser(c);
    if (user == null) {
        return c.json({ success: false, message: "Credenciales inválidas." }, 401);
    }
    c.set("user", user);
    await next();
}

// Si hay una sesión válida la deja en c.var.user; si no, continúa como
// anónimo. Se usa en rutas públicas con contenido protegido (p.ej.
// GET /inmuebles/:id para ver drafts desde el dashboard).
export async function optionalAuth(c: Context<AppEnv>, next: Next) {
    const user = await getUser(c);
    if (user != null) {
        c.set("user", user);
    }
    await next();
}

// Requiere además rol admin. Debe usarse siempre después de requireAuth.
// Responde 403: el frontend oculta el panel, pero el servidor es la
// verdadera barrera de seguridad.
export async function requireAdmin(c: Context<AppEnv>, next: Next) {
    if (c.get("user")?.role !== "admin") {
        return c.json({ success: false, message: "Se requiere rol de administrador." }, 403);
    }
    await next();
}
