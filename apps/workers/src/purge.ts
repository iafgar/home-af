import type { Env } from "./env";
import { r2Key } from "./storage";

//
// Borrado en dos fases:
//   1. Los endpoints de inmuebles marcan visibility='to_delete' (inmuebles y sus
//      uploads huérfanos). La UI los oculta de inmediato.
//   2. La purga física (cron / endpoint interno) borra de verdad: objetos R2,
//      filas de uploads e inmuebles, respetando el periodo de gracia.
//
// El helper referencedUploadIds es la protección contra imágenes compartidas:
// una imagen puede usarse en varios inmuebles, así que solo se marca/borra si
// ningún inmueble vivo la referencia.
//

export type PurgeCounts = {
    purged_uploads: number;
    purged_inmuebles: number;
    skipped_referenced: number;
};

export const DEFAULT_GRACE_SECONDS = 7 * 24 * 60 * 60;

// Lotes por corrida: la purga es idempotente, así que si quedan más filas se
// procesan en la siguiente ejecución sin agotar el tiempo/CPU del Worker.
const PURGE_BATCH_LIMIT = 500;

// Ids de uploads referenciados por la publicacion (portada + carrusel) de un
// inmueble. Tolera JSON corrupto o ids dummy (0 / no enteros).
export function imageIdsFromPublicacion(publicacion: unknown): number[] {
    if (publicacion == null || typeof publicacion !== "object") return [];

    const pub = publicacion as {
        portada?: unknown;
        carrusel?: unknown;
    };
    const ids = new Set<number>();

    const add = (value: unknown) => {
        const id = Number(value);
        if (Number.isInteger(id) && id > 0) ids.add(id);
    };

    add(pub.portada);
    if (Array.isArray(pub.carrusel)) {
        for (const item of pub.carrusel) {
            if (item != null && typeof item === "object") {
                add((item as { imagen_id?: unknown }).imagen_id);
            }
        }
    }

    return [...ids];
}

// Todos los uploads referenciados por inmuebles vivos (visibility != 'to_delete').
// `excludeInmuebleId` sirve para el PUT: el inmueble que se está editando aún
// apunta a las imágenes viejas en BD, pero queremos evaluar el resto.
export async function referencedUploadIds(
    db: D1Database,
    excludeInmuebleId?: number,
): Promise<Set<number>> {
    const where = excludeInmuebleId == null
        ? "visibility != 'to_delete'"
        : "visibility != 'to_delete' AND id != ?";
    const stmt = db.prepare(`SELECT publicacion FROM inmuebles WHERE ${where}`);
    const { results } = await (excludeInmuebleId == null
        ? stmt
        : stmt.bind(excludeInmuebleId)
    ).all<{ publicacion: string }>();

    const referenced = new Set<number>();
    for (const row of results) {
        try {
            for (const id of imageIdsFromPublicacion(JSON.parse(row.publicacion))) {
                referenced.add(id);
            }
        } catch {
            // Fila con JSON corrupto: no se puede evaluar; se ignora.
        }
    }
    return referenced;
}

// Resuelve la gracia configurada (segundos). Sin valor o inválido → 7 días.
export function graceSecondsFromEnv(env: Env): number {
    const parsed = Number(env.PURGE_GRACE_SECONDS);
    if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_GRACE_SECONDS;
    return Math.floor(parsed);
}

// Purga física de todo lo marcado to_delete cuya gracia ya venció.
// Orden deliberado: R2 antes que D1. Si el borrado en D1 falla, la fila sigue
// en to_delete y la próxima corrida reintenta (borrar una clave R2 inexistente
// es no-op); al revés, un fallo en R2 dejaría un objeto sin rastro en D1.
export async function purgar(env: Env, graceSeconds: number = graceSecondsFromEnv(env)): Promise<PurgeCounts> {
    const cutoff = Math.floor(Date.now() / 1000) - graceSeconds;

    // 1) Uploads marcados con la gracia cumplida.
    const { results: uploadCandidates } = await env.DB.prepare(
        `SELECT id FROM uploads
         WHERE visibility = 'to_delete' AND deleted_at IS NOT NULL AND deleted_at <= ?
         ORDER BY id LIMIT ?`,
    )
        .bind(cutoff, PURGE_BATCH_LIMIT)
        .all<{ id: number }>();

    // 2) Red de seguridad: si una imagen volvió a ser referenciada por un
    // inmueble vivo, no se borra (se reintentará evaluar en la próxima).
    const referenced = await referencedUploadIds(env.DB);
    const purgeable = uploadCandidates
        .map((row) => row.id)
        .filter((id) => !referenced.has(id));
    const skipped = uploadCandidates.length - purgeable.length;

    if (purgeable.length > 0) {
        await env.UPLOADS.delete(purgeable.map(r2Key));
        await env.DB.batch(
            purgeable.map((id) => env.DB.prepare("DELETE FROM uploads WHERE id = ?").bind(id)),
        );
    }

    // 3) Inmuebles marcados con la gracia cumplida (updated_at se fija al
    // marcarlos to_delete).
    const { results: inmuebleCandidates } = await env.DB.prepare(
        `SELECT id FROM inmuebles
         WHERE visibility = 'to_delete' AND updated_at <= ?
         ORDER BY id LIMIT ?`,
    )
        .bind(cutoff, PURGE_BATCH_LIMIT)
        .all<{ id: number }>();

    if (inmuebleCandidates.length > 0) {
        await env.DB.batch(
            inmuebleCandidates.map((row) =>
                env.DB.prepare("DELETE FROM inmuebles WHERE id = ?").bind(row.id),
            ),
        );
    }

    return {
        purged_uploads: purgeable.length,
        purged_inmuebles: inmuebleCandidates.length,
        skipped_referenced: skipped,
    };
}
