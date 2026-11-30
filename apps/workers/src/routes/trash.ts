import { Hono } from "hono";
import { requireAuth, type AppEnv } from "../middleware/auth";
import { graceSecondsFromEnv, imageIdsFromPublicacion } from "../purge";
import type { TrashInmueble, TrashUpload } from "../shared";

const trash = new Hono<AppEnv>();

type InmuebleTrashRow = {
    id: number;
    user_id: number;
    username: string | null;
    tipo: "casa" | "terreno" | "otro";
    contrato: "venta" | "renta";
    publicacion: string;
    precio00: number;
    estado: string;
    municipio: string;
    updated_at: number;
};

type UploadTrashRow = {
    id: number;
    user_id: number;
    username: string | null;
    mime_type: string;
    size: number;
    deleted_at: number;
};

function tituloFromPublicacion(raw: string): string {
    try {
        const pub = JSON.parse(raw) as { titulo?: unknown };
        return typeof pub.titulo === "string" ? pub.titulo : "";
    } catch {
        return "";
    }
}

// GET /api/v1/trash  (Bearer)
// Papelera: inmuebles y archivos marcados to_delete que aún están dentro del
// periodo de gracia. Un usuario ve solo lo suyo; un admin ve todo, con el
// dueño de cada elemento.
// → { success, grace_seconds, inmuebles: TrashInmueble[], uploads: TrashUpload[] }
trash.get("/", requireAuth, async (c) => {
    const user = c.get("user");
    const userId = user?.sub ?? 0;
    const isAdmin = user?.role === "admin";
    const graceSeconds = graceSecondsFromEnv(c.env);

    const inmuebleSql = `SELECT i.id, i.user_id, u.username, i.tipo, i.contrato,
            i.publicacion, i.precio00, i.estado, i.municipio, i.updated_at
        FROM inmuebles i
        LEFT JOIN users u ON u.id = i.user_id
        WHERE i.visibility = 'to_delete'${isAdmin ? "" : " AND i.user_id = ?"}
        ORDER BY i.updated_at DESC, i.id DESC`;
    const inmuebleStmt = c.env.DB.prepare(inmuebleSql);
    const { results: inmuebleRows } = await (isAdmin
        ? inmuebleStmt
        : inmuebleStmt.bind(userId)
    ).all<InmuebleTrashRow>();

    const inmuebles: TrashInmueble[] = inmuebleRows.map((row) => ({
        id: row.id,
        user_id: row.user_id,
        username: row.username ?? undefined,
        tipo: row.tipo,
        contrato: row.contrato,
        titulo: tituloFromPublicacion(row.publicacion),
        precio00: row.precio00,
        estado: row.estado,
        municipio: row.municipio,
        updated_at: row.updated_at,
    }));

    const uploadSql = `SELECT up.id, up.user_id, u.username, up.mime_type, up.size, up.deleted_at
        FROM uploads up
        LEFT JOIN users u ON u.id = up.user_id
        WHERE up.visibility = 'to_delete' AND up.deleted_at IS NOT NULL${isAdmin ? "" : " AND up.user_id = ?"}
        ORDER BY up.deleted_at DESC, up.id DESC`;
    const uploadStmt = c.env.DB.prepare(uploadSql);
    const { results: uploadRows } = await (isAdmin
        ? uploadStmt
        : uploadStmt.bind(userId)
    ).all<UploadTrashRow>();

    const uploads: TrashUpload[] = uploadRows.map((row) => ({
        id: row.id,
        user_id: row.user_id,
        username: row.username ?? undefined,
        mime_type: row.mime_type,
        size: row.size,
        deleted_at: row.deleted_at,
    }));

    return c.json({ success: true, grace_seconds: graceSeconds, inmuebles, uploads });
});

// POST /api/v1/trash/inmuebles/:id/restore  (Bearer; dueño o admin)
// Restaura el inmueble como 'private' (nunca revive público por accidente) y
// vuelve a marcar como públicas sus imágenes, que el borrado había ocultado.
// → { success, id, visibility }
trash.post("/inmuebles/:id/restore", requireAuth, async (c) => {
    const user = c.get("user");
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) {
        return c.json({ success: false, message: "Id inválido." }, 400);
    }

    const row = await c.env.DB.prepare(
        "SELECT user_id, publicacion FROM inmuebles WHERE id = ? AND visibility = 'to_delete'",
    )
        .bind(id)
        .first<{ user_id: number; publicacion: string }>();
    if (row == null) {
        return c.json({ success: false, message: "Inmueble no encontrado." }, 404);
    }
    if (row.user_id !== user?.sub && user?.role !== "admin") {
        return c.json({ success: false, message: "No autorizado." }, 403);
    }

    let publicacion: unknown = null;
    try {
        publicacion = JSON.parse(row.publicacion);
    } catch {
        // JSON corrupto: se restaura el inmueble sin tocar imágenes.
    }
    const imageIds = imageIdsFromPublicacion(publicacion);

    const statements = [
        c.env.DB.prepare(
            "UPDATE inmuebles SET visibility = 'private', updated_at = unixepoch() WHERE id = ?",
        ).bind(id),
    ];
    if (imageIds.length > 0) {
        statements.push(
            c.env.DB.prepare(
                `UPDATE uploads SET visibility = 'public', deleted_at = NULL
                 WHERE visibility = 'to_delete' AND id IN (${imageIds.map(() => "?").join(", ")})`,
            ).bind(...imageIds),
        );
    }

    await c.env.DB.batch(statements);

    return c.json({ success: true, id, visibility: "private" });
});

// POST /api/v1/trash/uploads/:id/restore  (Bearer; dueño o admin)
// → { success, id, visibility }
trash.post("/uploads/:id/restore", requireAuth, async (c) => {
    const user = c.get("user");
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) {
        return c.json({ success: false, message: "Id inválido." }, 400);
    }

    const row = await c.env.DB.prepare(
        "SELECT user_id FROM uploads WHERE id = ? AND visibility = 'to_delete'",
    )
        .bind(id)
        .first<{ user_id: number }>();
    if (row == null) {
        return c.json({ success: false, message: "Archivo no encontrado." }, 404);
    }
    if (row.user_id !== user?.sub && user?.role !== "admin") {
        return c.json({ success: false, message: "No autorizado." }, 403);
    }

    await c.env.DB.prepare(
        "UPDATE uploads SET visibility = 'public', deleted_at = NULL WHERE id = ?",
    )
        .bind(id)
        .run();

    return c.json({ success: true, id, visibility: "public" });
});

export default trash;
