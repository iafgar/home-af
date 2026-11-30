// Clave de R2 para el contenido de un upload (id de la fila en D1).
// Fuente única para uploads.ts y purge.ts: si cambia el formato, cambia acá.
export const r2Key = (id: number): string => `uploads/${id}`;
