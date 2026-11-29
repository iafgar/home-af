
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