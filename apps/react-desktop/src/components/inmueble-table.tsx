import { type Inmueble } from "../../../packages/ts-shared/schemas";
import { useState, useMemo } from "react";
import { EditIcon } from "./icons";
import { Link } from "@tanstack/react-router";

type SortKey = keyof Omit<Inmueble, "publicacion" | "num_interior">;
type SortDir = "asc" | "desc";

const COLUMNS: { key: SortKey; label: string }[] = [
    { key: "id", label: "ID" },
    { key: "tipo", label: "Tipo" },
    { key: "contrato", label: "Contrato" },
    { key: "precio00", label: "Precio" },
    { key: "area00", label: "Área (m²)" },
    { key: "estado", label: "Estado" },
    { key: "municipio", label: "Municipio" },
    { key: "asentamiento", label: "Asentamiento" },
    { key: "tipo_asentamiento", label: "Tipo Asent." },
    { key: "codigo_postal", label: "C.P." },
    { key: "num_exterior", label: "Núm. Ext." },
    //{ key: "publico", label: "Público" },
];

function SortIcon({ dir }: { dir: SortDir | null }) {
    if (!dir)
        return (
            <span className="ml-1 opacity-30 text-xs select-none">⇅</span>
        );
    return (
        <span className="ml-1 text-xs select-none">
            {dir === "asc" ? "↑" : "↓"}
        </span>
    );
}

function formatValue(key: SortKey, value: unknown): string {
    if (value === null || value === undefined) return "—";
    if (key === "precio00")
        return new Intl.NumberFormat("es-MX", {
            style: "currency",
            currency: "MXN",
            maximumFractionDigits: 0,
        }).format(Number(value) / 100);
    if (key === "area00" || key === "metros_construidos00")
        return `${(Number(value) / 100).toLocaleString("es-MX")} m²`;
    if (key === "metros_frente00" || key === "metros_fondo00")
        return `${(Number(value) / 100).toLocaleString("es-MX")} m`;
    return String(value);
}

const BADGE: Record<string, string> = {
    casa: "bg-amber-100 text-amber-800 border border-amber-300",
    terreno: "bg-lime-100 text-lime-800 border border-lime-300",
    otro: "bg-slate-100 text-slate-600 border border-slate-300",
    venta: "bg-mint-cream-100 text-mint-cream-800 border border-mint-cream-300",
    renta: "bg-vintage-berry-100 text-vintage-berry-800 border border-vintage-berry-300"
};

export default function InmueblesTable({ inmuebles = [] }: { inmuebles?: Inmueble[] }) {
    const [sortKey, setSortKey] = useState<SortKey>("id");
    const [sortDir, setSortDir] = useState<SortDir>("asc");

    const handleSort = (key: SortKey) => {
        if (key === sortKey) {
            setSortDir((d) => (d === "asc" ? "desc" : "asc"));
        } else {
            setSortKey(key);
            setSortDir("asc");
        }
    };

    const sorted = useMemo(() => {
        return [...inmuebles].sort((a, b) => {
            const av = a[sortKey] ?? "";
            const bv = b[sortKey] ?? "";
            const cmp = av < bv ? -1 : av > bv ? 1 : 0;
            return sortDir === "asc" ? cmp : -cmp;
        });
    }, [inmuebles, sortKey, sortDir]);

    return (
        <div
            className="font-sans"
            style={{ fontFamily: "'DM Sans', 'Segoe UI', sans-serif" }}
        >
            {/* Header */}
            <div className="mb-5">
                <h1
                    className="text-2xl font-bold tracking-tight text-text-inverse mb-1"
                    style={{ fontFamily: "'DM Serif Display', Georgia, serif" }}
                >
                    Inmuebles
                </h1>
                <p className="text-sm text-text-muted mt-0.5">
                    {inmuebles.length} propiedades · Ordenado por{" "}
                    <span className="font-medium text-text-inverse">
                        {COLUMNS.find((c) => c.key === sortKey)?.label}
                    </span>{" "}
                    {sortDir === "asc" ? "↑" : "↓"}
                </p>
            </div>

            {/* Table */}
            <div className="rounded-md shadow-sm border border-border-light bg-background-light">
                <table className="w-full text-sm border-collapse">
                        <thead>
                            <tr className="bg-background-light text-text uppercase">
                                {COLUMNS.map((col) => (
                                    <th
                                        key={col.key}
                                        onClick={() => handleSort(col.key)}
                                        className="px-4 py-3 text-left font-semibold whitespace-nowrap cursor-pointer select-none transition-colors hover:bg-background-hover first:rounded-tl-md last:rounded-tr-md"
                                    >
                                        <span className="flex items-center gap-0.5">
                                            {col.label}
                                            <SortIcon
                                                dir={sortKey === col.key ? sortDir : null}
                                            />
                                        </span>
                                    </th>
                                ))}
                                <th
                                    key={"editar"}
                                    className="px-4 py-3 text-left font-semibold whitespace-nowrap cursor-pointer select-none transition-colors hover:bg-background-hover first:rounded-tl-md last:rounded-tr-md"
                                >
                                    <span className="flex items-center gap-0.5">
                                        Editar
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {sorted.map((item, i) => {
                                const isEven = i % 2 === 0;
                                return (
                                    <tr
                                        key={item.id}
                                        className={`
                      transition-colors duration-0 hover:bg-background-hover
                      ${isEven ? "bg-white" : "bg-stone-50"}
                    `}
                                    >
                                        {COLUMNS.map((col) => {
                                            const raw = item[col.key];
                                            const isBadge =
                                                col.key === "tipo" || col.key === "contrato";
                                            return (
                                                <td
                                                    key={col.key}
                                                    className="px-4 py-2.5 text-text border-b border-border-light whitespace-nowrap"
                                                >
                                                    {isBadge ? (
                                                        <span
                                                            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${BADGE[String(raw)] ?? ""
                                                                }`}
                                                        >
                                                            {String(raw)}
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className={
                                                                col.key === "precio00"
                                                                    ? "font-semibold text-text"
                                                                    : col.key === "id"
                                                                        ? "text-text-muted font-mono text-xs"
                                                                        : ""
                                                            }
                                                        >
                                                            {formatValue(col.key, raw)}
                                                        </span>
                                                    )}
                                                </td>
                                            );
                                        })}
                                        <td
                                            key={"edit"}
                                            className="px-4 py-2.5 text-text border-b border-border-light whitespace-nowrap"
                                        >
                                            <Link
                                                to={`/dash/inmuebles/editar/${item.id}`}
                                            >
                                                <EditIcon />
                                            </Link>
                                        </td>
                                    </tr>
                                );
                            })}
                            {sorted.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={COLUMNS.length}
                                        className="text-center py-12 text-text-muted"
                                    >
                                        Sin inmuebles
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
            </div>
        </div>
    );
}