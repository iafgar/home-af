import { Hono } from "hono";
import { requireAuth, type AppEnv } from "../middleware/auth";

const uploads = new Hono<AppEnv>();

// El contenido vive en R2 bajo la clave "uploads/<id>" (id de la fila en D1).
const r2Key = (id: number) => `uploads/${id}`;

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

// GET /api/v1/uploads/list  (Bearer)
// → { success, uploads: Upload[] }
uploads.get("/list", requireAuth, async (c) => {
    const { results } = await c.env.DB.prepare(
        "SELECT id, user_id, status, mime_type, size FROM uploads WHERE status != 'to_delete' ORDER BY id DESC",
    ).all();
    return c.json({ success: true, uploads: results });
});

// POST /api/v1/uploads/new  (Bearer, multipart/form-data, campo "file")
// → { success, uploads: Upload } — el frontend lee data.uploads.id.
uploads.post("/new", requireAuth, async (c) => {
    const user = c.get("user");

    // formData() del Request estándar (Hono con .raw) — devuelve un FormData real.
    const form = await c.req.raw.formData().catch(() => null);
    const entry = form?.get("file");
    if (entry == null || typeof entry === "string") {
        return c.json({ success: false, message: "Falta el archivo (campo 'file')." }, 400);
    }
    const file = entry as File;
    if (file.size <= 0) {
        return c.json({ success: false, message: "El archivo está vacío." }, 400);
    }
    if (file.size > MAX_UPLOAD_BYTES) {
        return c.json({ success: false, message: "El archivo excede el límite de 10 MB." }, 413);
    }

    const mime_type = file.type || "application/octet-stream";

    // Primero la fila en D1 para obtener el id (y con él, la clave de R2).
    const insert = await c.env.DB.prepare(
        "INSERT INTO uploads (user_id, status, mime_type, size) VALUES (?, 'public', ?, ?)",
    )
        .bind(user?.sub, mime_type, file.size)
        .run();
    const id = insert.meta.last_row_id;

    // Si R2 falla, dejamos la BD consistente.
    try {
        // Buffer (no stream): más robusto en workerd local y archivos ≤ 10 MB.
        await c.env.UPLOADS.put(r2Key(id), await file.arrayBuffer(), {
            httpMetadata: { contentType: mime_type },
        });
    } catch (e) {
        await c.env.DB.prepare("DELETE FROM uploads WHERE id = ?").bind(id).run();
        console.error("R2 put failed:", e);
        return c.json({ success: false, message: "No se pudo guardar el archivo." }, 500);
    }

    return c.json(
        {
            success: true,
            uploads: { id, user_id: user?.sub, status: "public", mime_type, size: file.size },
        },
        201,
    );
});

// GET /api/v1/uploads/:id  (público: lo usan los <img src> del frontend
// sin header de Authorization)
uploads.get("/:id", async (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) {
        return c.json({ success: false, message: "Id inválido." }, 400);
    }

    const row = await c.env.DB.prepare(
        "SELECT id, mime_type FROM uploads WHERE id = ? AND status != 'to_delete'",
    )
        .bind(id)
        .first<{ id: number; mime_type: string }>();

    if (row == null) {
        return c.json({ success: false, message: "Archivo no encontrado." }, 404);
    }

    const object = await c.env.UPLOADS.get(r2Key(id));
    if (object == null) {
        return c.json({ success: false, message: "Archivo no encontrado." }, 404);
    }

    // Buffer (no stream) para la respuesta.
    return c.body(await object.arrayBuffer(), 200, {
        "Content-Type": row.mime_type,
        "Cache-Control": "public, max-age=86400",
    });
});

export default uploads;
