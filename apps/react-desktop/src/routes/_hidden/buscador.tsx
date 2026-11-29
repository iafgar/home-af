import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { inmuebleSearchSchema, type Inmueble, type InmuebleSearch } from '@shared/schemas'
import { ApiEndpoints } from '@/lib/api'
import { InmuebleCard } from '@/components/inmueble-card'
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'

//
// Buscador público de inmuebles.
// Los filtros viven en la URL (?q=...&tipo=...&precio_min=...) → búsquedas
// bookmarkeables y compartibles. El backend valida con el mismo schema
// (inmuebleSearchSchema de ts-shared) y devuelve solo status='public'.
//

export const Route = createFileRoute('/_hidden/buscador')({
    validateSearch: (search: Record<string, unknown>): InmuebleSearch => {
        // Tolerante con URLs editadas a mano: ignora params vacíos y,
        // si algo no parsea, cae a "sin filtros" en lugar de romper la ruta.
        const cleaned: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(search)) {
            if (typeof value === "string" && value.trim() === "") continue;
            if (value != null) cleaned[key] = value;
        }
        const parsed = inmuebleSearchSchema.safeParse(cleaned);
        return parsed.success ? parsed.data : {};
    },
    component: RouteComponent,
})

const ESTADOS_MEXICO = [
    "Aguascalientes", "Baja California", "Baja California Sur", "Campeche",
    "Chiapas", "Chihuahua", "Coahuila de Zaragoza", "Colima",
    "Ciudad de México", "Durango", "Guanajuato", "Guerrero",
    "Hidalgo", "Jalisco", "Estado de México", "Michoacán de Ocampo",
    "Morelos", "Nayarit", "Nuevo León", "Oaxaca",
    "Puebla", "Querétaro de Arteaga", "Quintana Roo", "San Luis Potosí",
    "Sinaloa", "Sonora", "Tabasco", "Tamaulipas",
    "Tlaxcala", "Veracruz de Ignacio de la Llave", "Yucatán", "Zacatecas",
]

// Estado del formulario: unidades amigables (pesos y m² como texto).
type FormState = {
    q: string
    tipo: string
    contrato: string
    estado: string
    municipio: string
    precioMin: string
    precioMax: string
    areaMin: string
    areaMax: string
}

// URL (enteros en centésimas) → form (pesos / m² legibles)
const centsToInput = (v?: number) => v == null ? "" : String(v / 100)

function searchToForm(search: InmuebleSearch): FormState {
    return {
        q: search.q ?? "",
        tipo: search.tipo ?? "",
        contrato: search.contrato ?? "",
        estado: search.estado ?? "",
        municipio: search.municipio ?? "",
        precioMin: centsToInput(search.precio_min),
        precioMax: centsToInput(search.precio_max),
        areaMin: centsToInput(search.area_min),
        areaMax: centsToInput(search.area_max),
    }
}

// Form (pesos / m²) → URL (enteros en centésimas, como precio00/area00)
function formToSearch(form: FormState): InmuebleSearch {
    const text = (s: string) => s.trim() === "" ? undefined : s.trim()
    const inputToCents = (raw: string) => {
        const n = Number(raw.replace(/,/g, "").trim())
        return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : undefined
    }

    return {
        q: text(form.q),
        tipo: form.tipo === "" ? undefined : form.tipo as InmuebleSearch["tipo"],
        contrato: form.contrato === "" ? undefined : form.contrato as InmuebleSearch["contrato"],
        estado: text(form.estado),
        municipio: text(form.municipio),
        precio_min: inputToCents(form.precioMin),
        precio_max: inputToCents(form.precioMax),
        area_min: inputToCents(form.areaMin),
        area_max: inputToCents(form.areaMax),
    }
}

const inputCls = "h-9 px-3 text-sm border border-stone-200 rounded-lg bg-white text-stone-800 outline-none focus:border-stone-400 focus:ring-2 focus:ring-stone-100 transition-all"
const labelCls = "text-xs text-stone-400"

function Field({ label, children }: { label: string, children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-1">
            <label className={labelCls}>{label}</label>
            {children}
        </div>
    )
}

function RouteComponent() {
    const navigate = useNavigate()
    const search = Route.useSearch()

    const [form, setForm] = useState<FormState>(() => searchToForm(search))
    const [results, setResults] = useState<Inmueble[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    // El form sigue a la URL (back/forward, enlaces compartidos)
    useEffect(() => {
        setForm(searchToForm(search))
    }, [search])

    // La búsqueda se dispara desde la URL, no desde el form
    const hasFilters = Object.values(search).some(v => v != null && v !== "")

    useEffect(() => {
        if (!hasFilters) {
            setResults([])
            return
        }

        setIsLoading(true)
        const fetchData = async () => {
            const result = await ApiEndpoints.v1.inmuebles.list(search)
            setIsLoading(false)
            if (!result.isSuccess) {
                setError("Error al realizar la búsqueda.")
                return
            }
            setError(null)
            setResults(result.value)
        }
        fetchData()
    }, [search, hasFilters])

    const onBuscar = (e: FormEvent) => {
        e.preventDefault()
        navigate({ to: "/buscador", search: formToSearch(form) })
    }

    const onLimpiar = () => {
        navigate({ to: "/buscador", search: {} })
    }

    const set = (key: keyof FormState) =>
        (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
            setForm(f => ({ ...f, [key]: e.target.value }))

    return (
        <main className='mx-2 lg:mx-4'>
            <h1 className="text-center text-3xl font-semibold my-8">Buscador de inmuebles</h1>

            <form
                onSubmit={onBuscar}
                className="max-w-4xl mx-auto bg-background-light border border-stone-200 rounded-lg p-4 lg:p-6 shadow-sm"
            >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="md:col-span-2">
                        <Field label="Texto libre (título, descripción, ubicación)">
                            <input
                                type="text"
                                value={form.q}
                                onChange={set("q")}
                                placeholder="p.ej. jardín, centro, patio..."
                                className={`${inputCls} w-full`}
                            />
                        </Field>
                    </div>

                    <Field label="Tipo">
                        <select value={form.tipo} onChange={set("tipo")} className={`${inputCls} w-full`}>
                            <option value="">Todos</option>
                            <option value="casa">Casa</option>
                            <option value="terreno">Terreno</option>
                            <option value="otro">Otro</option>
                        </select>
                    </Field>

                    <Field label="Contrato">
                        <select value={form.contrato} onChange={set("contrato")} className={`${inputCls} w-full`}>
                            <option value="">Todos</option>
                            <option value="venta">Venta</option>
                            <option value="renta">Renta</option>
                        </select>
                    </Field>

                    <Field label="Estado">
                        <select value={form.estado} onChange={set("estado")} className={`${inputCls} w-full`}>
                            <option value="">Todos</option>
                            {ESTADOS_MEXICO.map(e => <option key={e} value={e}>{e}</option>)}
                        </select>
                    </Field>

                    <Field label="Municipio">
                        <input
                            type="text"
                            value={form.municipio}
                            onChange={set("municipio")}
                            placeholder="p.ej. Querétaro"
                            className={`${inputCls} w-full`}
                        />
                    </Field>

                    <Field label="Precio mín. (MXN)">
                        <input
                            type="number" min="0" step="any"
                            value={form.precioMin}
                            onChange={set("precioMin")}
                            placeholder="1,500,000"
                            className={`${inputCls} w-full`}
                        />
                    </Field>

                    <Field label="Precio máx. (MXN)">
                        <input
                            type="number" min="0" step="any"
                            value={form.precioMax}
                            onChange={set("precioMax")}
                            placeholder="3,000,000"
                            className={`${inputCls} w-full`}
                        />
                    </Field>

                    <Field label="Área mín. (m²)">
                        <input
                            type="number" min="0" step="any"
                            value={form.areaMin}
                            onChange={set("areaMin")}
                            placeholder="100"
                            className={`${inputCls} w-full`}
                        />
                    </Field>

                    <Field label="Área máx. (m²)">
                        <input
                            type="number" min="0" step="any"
                            value={form.areaMax}
                            onChange={set("areaMax")}
                            placeholder="500"
                            className={`${inputCls} w-full`}
                        />
                    </Field>
                </div>

                <div className="flex justify-end gap-3 mt-4">
                    <button
                        type="button"
                        onClick={onLimpiar}
                        className="h-9 px-4 text-sm rounded-lg border border-stone-300 text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer"
                    >
                        Limpiar
                    </button>
                    <button
                        type="submit"
                        className="h-9 px-6 text-sm font-medium rounded-lg bg-background-dark text-text-inverse hover:opacity-90 transition-opacity cursor-pointer"
                    >
                        Buscar
                    </button>
                </div>
            </form>

            <section id="resultados" className="py-8">
                {isLoading && <p className="text-center text-stone-500">Cargando...</p>}
                {error != null && <p className="text-center text-vintage-berry-800">{error}</p>}

                {!isLoading && error == null && hasFilters && results.length === 0 && (
                    <p className="text-center text-stone-500">
                        No se encontraron inmuebles con esos criterios.
                    </p>
                )}

                {!isLoading && error == null && !hasFilters && (
                    <p className="text-center text-stone-500">
                        Define algunos filtros y presiona Buscar.
                    </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {results.map((item) => (
                        <InmuebleCard inmueble={item} key={item.id} />
                    ))}
                </div>
            </section>
        </main>
    )
}
