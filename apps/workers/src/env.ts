// Bindings del Worker (D1, R2 y vars de wrangler.jsonc).
export type Env = {
    DB: D1Database;
    UPLOADS: R2Bucket;
    JWT_SECRET: string;
};
