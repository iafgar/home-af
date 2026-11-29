// Tipado estructural (sin importar zod directamente): así no importa qué copia
// de zod resuelva cada paquete, los errores de validación de los schemas
// compartidos encajan aquí sin conflicto de tipos duplicados.
type ValidationIssue = {
    path: PropertyKey[];
    message: string;
};

// Convierte un ZodError en un mapa { "ruta.del.campo": "mensaje" },
// igual que hace validarInmueble() en el frontend.
export function mapIssues(error: { issues: ValidationIssue[] }): Record<string, string> {
    const errors: Record<string, string> = {};
    for (const issue of error.issues) {
        const key = issue.path.join(".");
        if (!(key in errors)) {
            errors[key] = issue.message;
        }
    }
    return errors;
}
