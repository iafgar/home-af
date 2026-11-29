// ((string | number)[] | (string | undefined)[])[]

export function SimpleTable({ rows }: { rows: { label: string, value: number | string | undefined }[] }) {
    return (
        <table className="w-full text-left border-collapse shadow-xs">
            <tbody>
                {rows.map(({ label, value }, i) => (
                    <tr
                        key={i}
                        className={i % 2 === 0 ? "bg-gray-50" : "bg-white"}
                    >
                        <td className="py-3 px-4 font-semibold text-gray-600 w-1/3 border-b border-gray-200">
                            {label}
                        </td>
                        <td className="py-3 px-4 text-gray-800 border-b border-gray-200">
                            {value == null ? "N/A" : value}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}