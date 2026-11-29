import type { Context, Next } from "hono";
import type { Env } from "../env";
import { verifyAccessToken, type AccessTokenPayload } from "../auth";
import { readAccessToken } from "../cookies";

export type AppEnv = {
    Bindings: Env;
    Variables: {
        user?: AccessTokenPayload;
    };
};

// El access token viaja en la cookie HttpOnly `access_token`; el frontend ya
// no lo maneja ni lo envía en un header Authorization.
async function getUser(c: Context<AppEnv>): Promise<AccessTokenPayload | null> {
    const token = readAccessToken(c);
    if (token == null) return null;
    return verifyAccessToken(c.env.JWT_SECRET, token);
}

// Requiere una sesión válida. Responde 401 si falta la cookie o es inválida:
// el frontend (authFetch en api.tsx) depende del status 401 para intentar
// refrescar la sesión y reintentar la petición.
export async function requireAuth(c: Context<AppEnv>, next: Next) {
    const payload = await getUser(c);
    if (payload == null) {
        return c.json({ success: false, message: "Credenciales inválidas." }, 401);
    }
    c.set("user", payload);
    await next();
}

// Si hay una sesión válida la deja en c.var.user; si no, continúa como
// anónimo. Se usa en rutas públicas con contenido protegido (p.ej.
// GET /inmuebles/:id para ver drafts desde el dashboard).
export async function optionalAuth(c: Context<AppEnv>, next: Next) {
    const payload = await getUser(c);
    if (payload != null) {
        c.set("user", payload);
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
