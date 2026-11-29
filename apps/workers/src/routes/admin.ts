import { Hono } from "hono";
import { userRoleUpdateSchema } from "../shared";
import { mapIssues } from "../validation";
import { requireAuth, requireAdmin, type AppEnv } from "../middleware/auth";

const admin = new Hono<AppEnv>();

// Todo el router exige sesión válida + rol admin.
admin.use("*", requireAuth, requireAdmin);

// GET /api/v1/admin/users  (Bearer admin)
// Lista de usuarios sin datos sensibles (nunca password_hash).
admin.get("/users", async (c) => {
    const rows = await c.env.DB.prepare(
        "SELECT id, role, username, email, created_at FROM users ORDER BY id",
    ).all();
    return c.json({ success: true, users: rows.results });
});

// PUT /api/v1/admin/users/:id/role  (Bearer admin + { role })
// Cambia el rol de un usuario. No permite cambiarse el rol a uno mismo, y
// invalida las sesiones del afectado para que el cambio surta efecto de
// inmediato (el rol viaja dentro del access token).
admin.put("/users/:id/role", async (c) => {
    const actor = c.get("user");
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) {
        return c.json({ success: false, message: "Usuario inválido." }, 400);
    }
    if (id === actor?.sub) {
        return c.json({ success: false, message: "No puedes cambiar tu propio rol." }, 400);
    }

    const body = await c.req.json().catch(() => null);
    const parsed = userRoleUpdateSchema.safeParse(body);
    if (!parsed.success) {
        return c.json(
            { success: false, message: "Rol inválido.", errors: mapIssues(parsed.error) },
            400,
        );
    }
    const { role } = parsed.data;

    const target = await c.env.DB.prepare("SELECT id, role FROM users WHERE id = ?")
        .bind(id)
        .first<{ id: number; role: string }>();
    if (target == null) {
        return c.json({ success: false, message: "Usuario no encontrado." }, 404);
    }

    if (target.role !== role) {
        await c.env.DB.prepare("UPDATE users SET role = ? WHERE id = ?")
            .bind(role, id)
            .run();
        await c.env.DB.prepare("UPDATE user_sessions SET status = 'invalid' WHERE user_id = ?")
            .bind(id)
            .run();
    }

    return c.json({ success: true });
});

export default admin;
