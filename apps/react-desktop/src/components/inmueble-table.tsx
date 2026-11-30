import { type Inmueble } from "@shared/schemas";
import { useState, useMemo } from "react";
import { BuildingIcon, EditIcon, TrashIcon } from "./icons";
import { Link } from "@tanstack/react-router";
import { Badge, type BadgeTone } from "./ui/badge";
import { EmptyState } from "./ui/empty-state";
import { Select } from "./ui/input";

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
    { key: "visibility", label: "Visibilidad" },
];

const BADGE_TONES: Record<string, BadgeTone> = {
    casa: "warning",
    terreno: "success",
    otro: "neutral",
    venta: "success",
    renta: "accent",
};

function SortIcon({ dir }: { dir: SortDir | null }) {
    if (!dir)
        return (
            <span className="ml-1 select-none text-[10px] opacity-40">⇅</span>
        );
    return (
        <span className="ml-1 select-none text-[10px] text-primary">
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

export default function InmueblesTable({
    inmuebles = [],
    onDelete,
    onVisibilityChange,
    canManage,
    savingVisibilityId,
}: {
    inmuebles?: Inmueble[];
    onDelete?: (inmueble: Inmueble) => void;
    onVisibilityChange?: (inmueble: Inmueble, visibility: "public" | "private") => void;
    canManage?: (inmueble: Inmueble) => boolean;
    savingVisibilityId?: number | bigint | null;
}) {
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

    if (sorted.length === 0) {
        return (
            <EmptyState
                icon={<BuildingIcon size={22} />}
                title="Sin inmuebles"
                description="No hay propiedades que coincidan con el filtro seleccionado."
            />
        );
    }

    return (
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
            <div className="scrollbar-thin overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                    <thead>
                        <tr className="bg-surface-muted text-xs uppercase tracking-wide text-muted">
                            {COLUMNS.map((col) => (
                                <th
                                    key={col.key}
                                    scope="col"
                                    onClick={() => handleSort(col.key)}
                                    className="whitespace-nowrap px-4 py-3 text-left font-semibold transition-colors first:pl-5 last:pr-5 hover:bg-surface-strong"
                                >
                                    <button
                                        type="button"
                                        className="inline-flex items-center gap-0.5 text-left"
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            handleSort(col.key);
                                        }}
                                    >
                                        {col.label}
                                        <SortIcon dir={sortKey === col.key ? sortDir : null} />
                                    </button>
                                </th>
                            ))}
                            <th
                                scope="col"
                                className="sticky right-0 z-10 whitespace-nowrap border-l border-border bg-surface-muted px-4 py-3 pr-5 text-right font-semibold shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.25)]"
                            >
                                Acciones
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {sorted.map((item) => (
                            <tr
                                key={item.id}
                                className="group border-b border-border/70 transition-colors last:border-0 hover:bg-surface-muted"
                            >
                                {COLUMNS.map((col) => {
                                    const raw = item[col.key];
                                    const isBadge =
                                        col.key === "tipo" || col.key === "contrato";

                                    if (col.key === "visibility") {
                                        const editable =
                                            onVisibilityChange != null &&
                                            (canManage?.(item) ?? true);
                                        return (
                                            <td
                                                key={col.key}
                                                className="whitespace-nowrap px-4 py-3 text-foreground first:pl-5"
                                            >
                                                {editable ? (
                                                    <Select
                                                        value={item.visibility}
                                                        onChange={(e) =>
                                                            onVisibilityChange?.(
                                                                item,
                                                                e.target.value as "public" | "private",
                                                            )
                                                        }
                                                        disabled={savingVisibilityId === item.id}
                                                        className="h-9 w-32 text-sm"
                                                        aria-label={`Visibilidad del inmueble ${item.id}`}
                                                    >
                                                        <option value="public">Público</option>
                                                        <option value="private">Privado</option>
                                                    </Select>
                                                ) : (
                                                    <Badge
                                                        tone={item.visibility === "public" ? "success" : "neutral"}
                                                    >
                                                        {item.visibility === "public" ? "Público" : "Privado"}
                                                    </Badge>
                                                )}
                                            </td>
                                        );
                                    }

                                    return (
                                        <td
                                            key={col.key}
                                            className="whitespace-nowrap px-4 py-3 text-foreground first:pl-5"
                                        >
                                            {isBadge ? (
                                                <Badge tone={BADGE_TONES[String(raw)] ?? "neutral"}>
                                                    {String(raw)}
                                                </Badge>
                                            ) : (
                                                <span
                                                    className={
                                                        col.key === "precio00"
                                                            ? "font-semibold text-foreground"
                                                            : col.key === "id"
                                                                ? "font-mono text-xs text-subtle"
                                                                : ""
                                                    }
                                                >
                                                    {formatValue(col.key, raw)}
                                                </span>
                                            )}
                                        </td>
                                    );
                                })}
                                <td className="sticky right-0 z-10 border-l border-border bg-surface px-4 py-3 pr-5 text-right transition-colors group-hover:bg-surface-muted">
                                    <div className="flex items-center justify-end gap-1">
                                        <Link
                                            to={`/dash/inmuebles/editar/${item.id}`}
                                            aria-label={`Editar inmueble ${item.id}`}
                                            title="Editar inmueble"
                                            className="inline-flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        >
                                            <EditIcon size={16} />
                                        </Link>
                                        {onDelete && (canManage?.(item) ?? true) && (
                                            <button
                                                type="button"
                                                onClick={() => onDelete(item)}
                                                aria-label={`Eliminar inmueble ${item.id}`}
                                                title="Eliminar inmueble"
                                                className="inline-flex size-8 items-center justify-center rounded-lg text-danger transition-colors hover:bg-danger-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            >
                                                <TrashIcon size={16} />
                                            </button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
