import type { Context, Next } from "hono";
import type { Env } from "../env";
import { verifyAccessToken, type AccessTokenPayload } from "../auth";

export type AppEnv = {
    Bindings: Env;
    Variables: {
        user?: AccessTokenPayload;
    };
};

function extractBearerToken(c: Context<AppEnv>): string | null {
    const header = c.req.header("Authorization");
    if (header == null) return null;
    const match = header.match(/^Bearer\s+(.+)$/i);
    return match != null ? match[1] : null;
}

// Requiere un access token válido. Responde 401 si falta o es inválido:
// el frontend (authFetch en api.tsx) depende del status 401 para intentar
// refrescar el token y reintentar la petición.
export async function requireAuth(c: Context<AppEnv>, next: Next) {
    const token = extractBearerToken(c);
    if (token == null) {
        return c.json({ success: false, message: "Falta el token de acceso." }, 401);
    }
    const payload = await verifyAccessToken(c.env.JWT_SECRET, token);
    if (payload == null) {
        return c.json({ success: false, message: "Credenciales inválidas." }, 401);
    }
    c.set("user", payload);
    await next();
}

// Si viene un token válido lo deja en c.var.user; si no (o es inválido),
// continúa como anónimo. Se usa en rutas públicas con contenido protegido
// (p.ej. GET /inmuebles/:id para ver drafts desde el dashboard).
export async function optionalAuth(c: Context<AppEnv>, next: Next) {
    const token = extractBearerToken(c);
    if (token != null) {
        const payload = await verifyAccessToken(c.env.JWT_SECRET, token);
        if (payload != null) {
            c.set("user", payload);
        }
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
