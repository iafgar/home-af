import { Hono } from "hono";
import { inmuebleInputSchema, inmuebleSearchSchema, type Inmueble, type InmuebleInput } from "../shared";
import { mapIssues } from "../validation";
import { requireAuth, optionalAuth, type AppEnv } from "../middleware/auth";

const inmuebles = new Hono<AppEnv>();

// Columnas planas de la tabla; publicacion es JSON y se parsea al devolver.
const SELECT_COLUMNS = `id, user_id, status, tipo, contrato, publicacion,
    area00, precio00, estado, municipio, codigo_postal, asentamiento, tipo_asentamiento,
    num_exterior, num_interior,
    metros_construidos00, num_areas, num_recamaras, num_banos, num_cocheras, num_piscinas,
    regimen_propiedad, uso_suelo, metros_frente00, metros_fondo00`;

type InmuebleRow = Omit<Inmueble, "publicacion"> & { publicacion: string };

function rowToInmueble(row: InmuebleRow): Inmueble {
    return {
        ...row,
        publicacion: JSON.parse(row.publicacion),
    };
}

function inmuebleValues(
    userId: number,
    data: InmuebleInput,
): {
    columns: string[];
    values: (string | number | null)[];
} {
    return {
        columns: [
            "user_id", "status", "tipo", "contrato", "publicacion",
            "area00", "precio00", "estado", "municipio", "codigo_postal",
            "asentamiento", "tipo_asentamiento", "num_exterior", "num_interior",
            // casa
            "metros_construidos00", "num_areas", "num_recamaras", "num_banos", "num_cocheras", "num_piscinas",
            // terreno
            "regimen_propiedad", "uso_suelo", "metros_frente00", "metros_fondo00",
        ],
        values: [
            userId, data.status, data.tipo, data.contrato, JSON.stringify(data.publicacion),
            data.area00, data.precio00, data.estado, data.municipio, data.codigo_postal,
            data.asentamiento, data.tipo_asentamiento, data.num_exterior, data.num_interior ?? null,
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
// SIEMPRE devuelve solo status='public', sin importar la sesión: la página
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
    const clauses: string[] = ["status = 'public'"];
    const values: (string | number)[] = [];

    if (filters.q != null) {
        // Texto libre: título y descripción viven dentro del JSON publicacion
        // (json_extract), el resto en columnas planas.
        const like = `%${filters.q}%`;
        clauses.push(`(
            json_extract(publicacion, '$.titulo') LIKE ?
            OR json_extract(publicacion, '$.descripcion') LIKE ?
            OR estado LIKE ?
            OR municipio LIKE ?
            OR asentamiento LIKE ?
        )`);
        values.push(like, like, like, like, like);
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
        clauses.push("estado LIKE ?");
        values.push(`%${filters.estado}%`);
    }
    if (filters.municipio != null) {
        clauses.push("municipio LIKE ?");
        values.push(`%${filters.municipio}%`);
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
        `SELECT ${SELECT_COLUMNS} FROM inmuebles WHERE ${clauses.join(" AND ")} ORDER BY id DESC`,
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
        `SELECT ${SELECT_COLUMNS} FROM inmuebles WHERE status != 'to_delete' ORDER BY id DESC`,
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
        `SELECT ${SELECT_COLUMNS} FROM inmuebles WHERE id = ? AND status != 'to_delete'`,
    )
        .bind(id)
        .first<InmuebleRow>();

    if (row == null) {
        return c.json({ success: false, message: "Inmueble no encontrado." }, 404);
    }
    if (c.get("user") == null && row.status !== "public") {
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

    const existing = await c.env.DB.prepare("SELECT user_id FROM inmuebles WHERE id = ?")
        .bind(id)
        .first<{ user_id: number }>();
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

    const { columns, values } = inmuebleValues(existing.user_id, parsed.data);
    const assignments = columns.map((col) => `${col} = ?`).join(", ");
    values.push(id);

    await c.env.DB.prepare(
        `UPDATE inmuebles SET ${assignments}, updated_at = unixepoch() WHERE id = ?`,
    )
        .bind(...values)
        .run();

    return c.json({ success: true, id });
});

export default inmuebles;
