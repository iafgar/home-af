import { Hono } from "hono";
import {
    inmuebleInputSchema,
    inmuebleSearchSchema,
    inmuebleVisibilityUpdateSchema,
    type Inmueble,
    type InmuebleInput,
} from "../shared";
import { mapIssues } from "../validation";
import { requireAuth, optionalAuth, type AppEnv } from "../middleware/auth";
import { normalizarTexto } from "../normalize";
import { imageIdsFromPublicacion, referencedUploadIds } from "../purge";

const inmuebles = new Hono<AppEnv>();

// Columnas planas de la tabla; publicacion/keywords son JSON y se parsean al
// devolver. Las columnas *_norm son internas de búsqueda y no se retornan.
const SELECT_COLUMNS = `id, user_id, visibility, tipo, contrato, publicacion,
    area00, precio00, estado, municipio, codigo_postal, asentamiento, tipo_asentamiento,
    num_exterior, num_interior, keywords,
    metros_construidos00, num_areas, num_recamaras, num_banos, num_cocheras, num_piscinas,
    regimen_propiedad, uso_suelo, metros_frente00, metros_fondo00,
    created_at, updated_at`;

type InmuebleRow = Omit<Inmueble, "publicacion" | "keywords"> & {
    publicacion: string;
    keywords: string;
};

function rowToInmueble(row: InmuebleRow): Inmueble {
    return {
        ...row,
        publicacion: JSON.parse(row.publicacion),
        keywords: JSON.parse(row.keywords || "[]"),
    };
}

// Columnas derivadas de búsqueda: copias normalizadas (minúsculas, sin
// diacríticos, ñ→n) que se recalculan en cada escritura. search_norm es la
// concatenación de los campos de texto libre + keywords del usuario.
function normValues(data: InmuebleInput): {
    search_norm: string;
    estado_norm: string;
    municipio_norm: string;
} {
    const keywords = data.keywords ?? [];
    return {
        search_norm: normalizarTexto(
            `${data.publicacion.titulo} ${data.publicacion.descripcion} ${data.asentamiento} ${keywords.join(" ")}`,
        ),
        estado_norm: normalizarTexto(data.estado),
        municipio_norm: normalizarTexto(data.municipio),
    };
}

function inmuebleValues(
    userId: number,
    data: InmuebleInput,
): {
    columns: string[];
    values: (string | number | null)[];
} {
    const norms = normValues(data);
    return {
        columns: [
            "user_id", "visibility", "tipo", "contrato", "publicacion",
            "area00", "precio00", "estado", "municipio", "codigo_postal",
            "asentamiento", "tipo_asentamiento", "num_exterior", "num_interior",
            "keywords", "search_norm", "estado_norm", "municipio_norm",
            // casa
            "metros_construidos00", "num_areas", "num_recamaras", "num_banos", "num_cocheras", "num_piscinas",
            // terreno
            "regimen_propiedad", "uso_suelo", "metros_frente00", "metros_fondo00",
        ],
        values: [
            userId, data.visibility, data.tipo, data.contrato, JSON.stringify(data.publicacion),
            data.area00, data.precio00, data.estado, data.municipio, data.codigo_postal,
            data.asentamiento, data.tipo_asentamiento, data.num_exterior, data.num_interior ?? null,
            JSON.stringify(data.keywords ?? []), norms.search_norm, norms.estado_norm, norms.municipio_norm,
            // casa (la unión discriminada garantiza los campos requeridos por tipo)
            data.tipo === "casa" ? data.metros_construidos00 : null,
            data.tipo === "casa" ? data.num_areas : null,
            data.tipo === "casa" ? (data.num_recamaras ?? null) : null,
            data.tipo === "casa" ? (data.num_banos ?? null) : null,
            data.tipo === "casa" ? (data.num_cocheras ?? null) : null,
            data.tipo === "casa" ? (data.num_piscinas ?? null) : null,
            // terreno
            data.tipo === "terreno" ? data.regimen_propiedad : null,
            data.tipo === "terreno" ? data.uso_suelo : null,
            data.tipo === "terreno" ? data.metros_frente00 : null,
            data.tipo === "terreno" ? data.metros_fondo00 : null,
        ],
    };
}

function placeholders(n: number): string {
    return Array(n).fill("?").join(", ");
}

// GET /api/v1/inmuebles/list  (público puro)
// SIEMPRE devuelve solo visibility='public', sin importar la sesión: la página
// pública nunca puede contaminarse con drafts/privados. Acepta los filtros
// del buscador como query params (todos opcionales).
// → { success, inmuebles: Inmueble[] }
inmuebles.get("/list", async (c) => {
    // Tolerante con URLs editadas a mano: los params vacíos se ignoran.
    const raw = c.req.query();
    const cleaned = Object.fromEntries(
        Object.entries(raw).filter(([, v]) => v != null && v !== ""),
    );

    const parsed = inmuebleSearchSchema.safeParse(cleaned);
    if (!parsed.success) {
        return c.json(
            { success: false, message: "Filtros inválidos.", errors: mapIssues(parsed.error) },
            400,
        );
    }
    const filters = parsed.data;

    // WHERE dinámico: SIEMPRE base 'public' + binds parametrizados.
    const clauses: string[] = ["visibility = 'public'"];
    const values: (string | number)[] = [];

    if (filters.q != null) {
        // Texto libre sobre las columnas normalizadas (minúsculas, sin
        // diacríticos, ñ→n): "jardin" y "GARDIN" encuentran "jardín".
        // search_norm = titulo + descripcion + asentamiento + keywords.
        const like = `%${normalizarTexto(filters.q)}%`;
        clauses.push("(search_norm LIKE ? OR estado_norm LIKE ? OR municipio_norm LIKE ?)");
        values.push(like, like, like);
    }
    if (filters.tipo != null) {
        clauses.push("tipo = ?");
        values.push(filters.tipo);
    }
    if (filters.contrato != null) {
        clauses.push("contrato = ?");
        values.push(filters.contrato);
    }
    if (filters.estado != null) {
        clauses.push("estado_norm LIKE ?");
        values.push(`%${normalizarTexto(filters.estado)}%`);
    }
    if (filters.municipio != null) {
        clauses.push("municipio_norm LIKE ?");
        values.push(`%${normalizarTexto(filters.municipio)}%`);
    }
    if (filters.precio_min != null) {
        clauses.push("precio00 >= ?");
        values.push(filters.precio_min);
    }
    if (filters.precio_max != null) {
        clauses.push("precio00 <= ?");
        values.push(filters.precio_max);
    }
    if (filters.area_min != null) {
        clauses.push("area00 >= ?");
        values.push(filters.area_min);
    }
    if (filters.area_max != null) {
        clauses.push("area00 <= ?");
        values.push(filters.area_max);
    }

    const { results } = await c.env.DB.prepare(
        `SELECT ${SELECT_COLUMNS} FROM inmuebles WHERE ${clauses.join(" AND ")} ORDER BY updated_at DESC, id DESC`,
    )
        .bind(...values)
        .all<InmuebleRow>();

    return c.json({ success: true, inmuebles: results.map(rowToInmueble) });
});

// GET /api/v1/inmuebles/list/all  (Bearer)
// Todos los no borrados, para el dashboard (necesita ver drafts/privados).
// → { success, inmuebles: Inmueble[] }
inmuebles.get("/list/all", requireAuth, async (c) => {
    const { results } = await c.env.DB.prepare(
        `SELECT ${SELECT_COLUMNS} FROM inmuebles WHERE visibility != 'to_delete' ORDER BY updated_at DESC, id DESC`,
    ).all<InmuebleRow>();
    return c.json({ success: true, inmuebles: results.map(rowToInmueble) });
});

// GET /api/v1/inmuebles/:id  (auth opcional)
// Con sesión válida devuelve cualquier inmueble no borrado (el dashboard
// necesita ver drafts); anónimo solo ve los publicados.
// → { success, inmueble: Inmueble }
inmuebles.get("/:id", optionalAuth, async (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) {
        return c.json({ success: false, message: "Id inválido." }, 400);
    }

    const row = await c.env.DB.prepare(
        `SELECT ${SELECT_COLUMNS} FROM inmuebles WHERE id = ? AND visibility != 'to_delete'`,
    )
        .bind(id)
        .first<InmuebleRow>();

    if (row == null) {
        return c.json({ success: false, message: "Inmueble no encontrado." }, 404);
    }
    if (c.get("user") == null && row.visibility !== "public") {
        return c.json({ success: false, message: "Inmueble no encontrado." }, 404);
    }

    return c.json({ success: true, inmueble: rowToInmueble(row) });
});

// POST /api/v1/inmuebles/new  (Bearer + InmuebleInput)
// → { success, id } | { success: false, message, errors }
inmuebles.post("/new", requireAuth, async (c) => {
    const user = c.get("user");

    const body = await c.req.json().catch(() => null);
    const parsed = inmuebleInputSchema.safeParse(body);
    if (!parsed.success) {
        return c.json(
            { success: false, message: "Datos del inmueble inválidos.", errors: mapIssues(parsed.error) },
            400,
        );
    }

    const { columns, values } = inmuebleValues(user?.sub ?? 0, parsed.data);
    const result = await c.env.DB.prepare(
        `INSERT INTO inmuebles (${columns.join(", ")}) VALUES (${placeholders(values.length)})`,
    )
        .bind(...values)
        .run();

    // Si el inmueble reutiliza imágenes que estaban marcadas para purga, se
    // restauran: vuelven a tener una referencia viva.
    const imageIds = imageIdsFromPublicacion(parsed.data.publicacion);
    if (imageIds.length > 0) {
        await c.env.DB.prepare(
            `UPDATE uploads SET visibility = 'public', deleted_at = NULL
             WHERE visibility = 'to_delete' AND id IN (${placeholders(imageIds.length)})`,
        )
            .bind(...imageIds)
            .run();
    }

    return c.json({ success: true, id: result.meta.last_row_id }, 201);
});

// PUT /api/v1/inmuebles/:id  (Bearer + InmuebleInput)
// Solo el dueño o un admin pueden editar.
// → { success, id } | { success: false, message, errors }
inmuebles.put("/:id", requireAuth, async (c) => {
    const user = c.get("user");
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) {
        return c.json({ success: false, message: "Id inválido." }, 400);
    }

    const existing = await c.env.DB.prepare(
        "SELECT user_id, publicacion FROM inmuebles WHERE id = ? AND visibility != 'to_delete'",
    )
        .bind(id)
        .first<{ user_id: number; publicacion: string }>();
    if (existing == null) {
        return c.json({ success: false, message: "Inmueble no encontrado." }, 404);
    }
    if (existing.user_id !== user?.sub && user?.role !== "admin") {
        return c.json({ success: false, message: "No autorizado." }, 403);
    }

    const body = await c.req.json().catch(() => null);
    const parsed = inmuebleInputSchema.safeParse(body);
    if (!parsed.success) {
        return c.json(
            { success: false, message: "Datos del inmueble inválidos.", errors: mapIssues(parsed.error) },
            400,
        );
    }

    let oldPublicacion: unknown = null;
    try {
        oldPublicacion = JSON.parse(existing.publicacion);
    } catch {
        // JSON corrupto: no hay imágenes viejas que marcar.
    }

    const { columns, values } = inmuebleValues(existing.user_id, parsed.data);
    const assignments = columns.map((col) => `${col} = ?`).join(", ");
    values.push(id);

    const statements = [
        c.env.DB.prepare(
            `UPDATE inmuebles SET ${assignments}, updated_at = unixepoch() WHERE id = ?`,
        ).bind(...values),
    ];

    // Imágenes que este inmueble dejó de usar al editar: si ningún otro
    // inmueble vivo las referencia, se marcan para purga.
    const newIds = imageIdsFromPublicacion(parsed.data.publicacion);
    const newIdSet = new Set(newIds);
    const removedIds = imageIdsFromPublicacion(oldPublicacion)
        .filter((imgId) => !newIdSet.has(imgId));

    if (removedIds.length > 0) {
        // Se excluye este inmueble de la consulta: en BD todavía apunta a las
        // imágenes viejas, pero el UPDATE de arriba está por reemplazarlas.
        const referenced = await referencedUploadIds(c.env.DB, id);
        const toMark = removedIds.filter((imgId) => !referenced.has(imgId));
        if (toMark.length > 0) {
            statements.push(
                c.env.DB.prepare(
                    `UPDATE uploads SET visibility = 'to_delete', deleted_at = COALESCE(deleted_at, unixepoch())
                     WHERE id IN (${placeholders(toMark.length)})`,
                ).bind(...toMark),
            );
        }
    }

    // Si una imagen vuelve a usarse después de haber sido marcada, se restaura.
    if (newIds.length > 0) {
        statements.push(
            c.env.DB.prepare(
                `UPDATE uploads SET visibility = 'public', deleted_at = NULL
                 WHERE visibility = 'to_delete' AND id IN (${placeholders(newIds.length)})`,
            ).bind(...newIds),
        );
    }

    await c.env.DB.batch(statements);

    return c.json({ success: true, id });
});

// PUT /api/v1/inmuebles/:id/visibility  (Bearer + { visibility })
// Cambio rápido desde el dashboard, sin reenviar el formulario completo.
// Solo public/private: mover a la papelera es DELETE /:id.
// → { success, id, visibility } | { success: false, message, errors }
inmuebles.put("/:id/visibility", requireAuth, async (c) => {
    const user = c.get("user");
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) {
        return c.json({ success: false, message: "Id inválido." }, 400);
    }

    const existing = await c.env.DB.prepare(
        "SELECT user_id FROM inmuebles WHERE id = ? AND visibility != 'to_delete'",
    )
        .bind(id)
        .first<{ user_id: number }>();
    if (existing == null) {
        return c.json({ success: false, message: "Inmueble no encontrado." }, 404);
    }
    if (existing.user_id !== user?.sub && user?.role !== "admin") {
        return c.json({ success: false, message: "No autorizado." }, 403);
    }

    const body = await c.req.json().catch(() => null);
    const parsed = inmuebleVisibilityUpdateSchema.safeParse(body);
    if (!parsed.success) {
        return c.json(
            { success: false, message: "Visibilidad inválida.", errors: mapIssues(parsed.error) },
            400,
        );
    }

    await c.env.DB.prepare(
        "UPDATE inmuebles SET visibility = ?, updated_at = unixepoch() WHERE id = ?",
    )
        .bind(parsed.data.visibility, id)
        .run();

    return c.json({ success: true, id, visibility: parsed.data.visibility });
});

// DELETE /api/v1/inmuebles/:id  (Bearer)
// Borrado en dos fases (fase 1): marca el inmueble y sus imágenes huérfanas
// como visibility='to_delete' para que desaparezcan de listados, detalle y
// biblioteca. La purga física (R2 + D1) la hace el cron/endpoint interno.
// Solo el dueño o un admin pueden eliminarlo.
// → { success, id } | { success: false, message }
inmuebles.delete("/:id", requireAuth, async (c) => {
    const user = c.get("user");
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) {
        return c.json({ success: false, message: "Id inválido." }, 400);
    }

    const existing = await c.env.DB.prepare(
        "SELECT user_id, publicacion FROM inmuebles WHERE id = ? AND visibility != 'to_delete'",
    )
        .bind(id)
        .first<{ user_id: number; publicacion: string }>();
    if (existing == null) {
        return c.json({ success: false, message: "Inmueble no encontrado." }, 404);
    }
    if (existing.user_id !== user?.sub && user?.role !== "admin") {
        return c.json({ success: false, message: "No autorizado." }, 403);
    }

    let publicacion: unknown = null;
    try {
        publicacion = JSON.parse(existing.publicacion);
    } catch {
        // JSON corrupto: no hay imágenes que marcar.
    }

    const imageIds = imageIdsFromPublicacion(publicacion);
    // Las imágenes se pueden reutilizar entre inmuebles: solo se marcan las
    // que ningún otro inmueble vivo referencia.
    const referenced = imageIds.length > 0
        ? await referencedUploadIds(c.env.DB, id)
        : new Set<number>();
    const toMark = imageIds.filter((imgId) => !referenced.has(imgId));

    const statements = [
        c.env.DB.prepare(
            "UPDATE inmuebles SET visibility = 'to_delete', updated_at = unixepoch() WHERE id = ?",
        ).bind(id),
    ];
    if (toMark.length > 0) {
        statements.push(
            c.env.DB.prepare(
                `UPDATE uploads SET visibility = 'to_delete', deleted_at = COALESCE(deleted_at, unixepoch())
                 WHERE id IN (${placeholders(toMark.length)})`,
            ).bind(...toMark),
        );
    }

    await c.env.DB.batch(statements);

    return c.json({ success: true, id });
});

export default inmuebles;
