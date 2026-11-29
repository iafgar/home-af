// Une clases descartando valores falsy. Evita traer una dependencia extra
// solo para el clásico patrón de clases condicionales.
export function cn(...classes: Array<string | false | null | undefined>): string {
    return classes.filter(Boolean).join(" ");
}

export const TIPO_ICONS: Record<string, string> = {
    Casa: "🏠",
    Departamento: "🏢",
    "Local Comercial": "🏪",
    Terreno: "🌿",
};

export const formatMoney = (precio: number) =>
    new Intl.NumberFormat("es-MX", {
        style: "currency",
        currency: "MXN",
        maximumFractionDigits: 0,
    }).format(precio);


export const formatMetric = (value: number) => {
    return `${(Number(value) / 100).toLocaleString("es-MX")} m²`;
}

export const capitalizeString = (str: string) => {
    if (str.length == 0) return "";
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// created_at se guarda en segundos (unixepoch) y expires_at en milisegundos.
export const formatDate = (value: number, unit: "s" | "ms" = "ms") => {
    const date = new Date(unit === "s" ? value * 1000 : value);
    return date.toLocaleDateString("es-MX", { year: "numeric", month: "short", day: "numeric" });
}