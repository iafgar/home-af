import { Hono } from "hono";
import type { AppEnv } from "../middleware/auth";
import { graceSecondsFromEnv, purgar } from "../purge";

const internal = new Hono<AppEnv>();

// Tope para el override manual de la gracia (30 días).
const MAX_GRACE_SECONDS = 30 * 24 * 60 * 60;

// Comparación de longitud constante para no filtrar el secreto por timing.
function safeEqual(a: string, b: string): boolean {
    const encoder = new TextEncoder();
    const ea = encoder.encode(a);
    const eb = encoder.encode(b);
    if (ea.length !== eb.length) return false;
    let diff = 0;
    for (let i = 0; i < ea.length; i++) diff |= ea[i] ^ eb[i];
    return diff === 0;
}

// Prefijo interno: estas rutas no usan sesión de usuario. Las invoca el cron
// (o un operador a mano) con el secreto compartido. No se exponen en el
// frontend ni en api.tsx.
internal.use("*", async (c, next) => {
    const expected = c.env.PURGE_SECRET;
    const provided = c.req.header("X-Purge-Token") ?? "";
    if (expected == null || expected.length === 0 || !safeEqual(provided, expected)) {
        return c.json({ success: false, message: "No autorizado." }, 401);
    }
    await next();
});

// POST /api/v1/internal/purge
// Purga física de inmuebles/uploads en to_delete cuya gracia ya venció.
// Body opcional: { "grace_seconds": 0 } para operaciones manuales o pruebas
// (rango 0..30 días). Sin body usa PURGE_GRACE_SECONDS o 7 días.
// → { success, grace_seconds, purged_uploads, purged_inmuebles, skipped_referenced }
internal.post("/purge", async (c) => {
    const body = (await c.req.json().catch(() => null)) as { grace_seconds?: unknown } | null;

    let graceSeconds = graceSecondsFromEnv(c.env);
    if (body?.grace_seconds != null) {
        const parsed = Number(body.grace_seconds);
        if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_GRACE_SECONDS) {
            return c.json({ success: false, message: "grace_seconds inválido." }, 400);
        }
        graceSeconds = parsed;
    }

    const counts = await purgar(c.env, graceSeconds);
    return c.json({ success: true, grace_seconds: graceSeconds, ...counts });
});

export default internal;
