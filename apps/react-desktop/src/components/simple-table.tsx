import { cn } from "@/lib/utils";

export function SimpleTable({
    rows,
    className,
}: {
    rows: { label: string; value: number | string | undefined }[];
    className?: string;
}) {
    if (rows.length === 0) {
        return <p className="py-4 text-sm text-muted">No hay detalles disponibles.</p>;
    }

    return (
        <div
            className={cn(
                "overflow-hidden rounded-lg border border-border",
                className,
            )}
        >
            <table className="w-full border-collapse text-left text-sm">
                <tbody>
                    {rows.map(({ label, value }, index) => (
                        <tr
                            key={label}
                            className={cn(
                                "border-b border-border last:border-0",
                                index % 2 === 0 ? "bg-surface" : "bg-surface-muted/50",
                            )}
                        >
                            <td className="w-1/3 px-4 py-3 font-medium text-muted">{label}</td>
                            <td className="px-4 py-3 text-foreground">
                                {value == null || value === "" ? (
                                    <span className="text-subtle">N/A</span>
                                ) : (
                                    value
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
