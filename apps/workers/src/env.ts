// Bindings del Worker (D1, R2 y vars de wrangler.jsonc).
// La sesión es opaca y vive en D1: no hay secreto JWT que configurar.
export type Env = {
    DB: D1Database;
    UPLOADS: R2Bucket;
    // Secreto del endpoint interno de purga (cron). En producción se define
    // con `wrangler secret put PURGE_SECRET`.
    PURGE_SECRET: string;
    // Periodo de gracia en segundos antes de borrar físicamente lo marcado
    // to_delete. Si falta, la purga usa 7 días.
    PURGE_GRACE_SECONDS?: string;
};
