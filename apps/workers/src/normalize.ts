// Normalización de texto para búsqueda: minúsculas, sin diacríticos y
// con ñ mapeada a n ("GARDÍN" → "jardin" queda comparable con "jardín").
//
// Se aplica en dos lados que deben coincidir exactamente:
//   - Al escribir: columnas search_norm/estado_norm/municipio_norm (POST/PUT).
//   - Al buscar: el valor de q/estado/municipio en GET /inmuebles/list.
//
// La ñ no necesita reemplazo explícito: en NFD se descompone como n + tilde
// combinante (U+0303), y el strip de \p{M} la deja en "n" (igual con Ñ→N→n).
// El toLowerCase va al final: sobre la base ya descompuesta no recompone nada.

export function normalizarTexto(texto: string): string {
    return texto
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase();
}
