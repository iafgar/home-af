import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { inmuebleSearchSchema, type Inmueble, type InmuebleSearch } from '@shared/schemas'
import { ApiEndpoints } from '@/lib/api'
import { InmuebleCard } from '@/components/inmueble-card'
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { Card } from '@/components/ui/card'
import { Field, Input, Select } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { CardGridSkeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/empty-state'
import { BuildingIcon, RefreshIcon, SearchIcon } from '@/components/icons'

//
// Catálogo público de inmuebles.
// Sin filtros muestra todos los publicados (ordenados por updated_at desde
// el backend). Los filtros viven en la URL (?q=...&tipo=...&precio_min=...)
// → búsquedas bookmarkeables y compartibles. El backend valida con el mismo
// schema (inmuebleSearchSchema de ts-shared) y devuelve solo visibility='public'.
//

export const Route = createFileRoute('/_hidden/inmuebles/')({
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

function RouteComponent() {
    const navigate = useNavigate()
    const search = Route.useSearch()

    const [form, setForm] = useState<FormState>(() => searchToForm(search))
    const [results, setResults] = useState<Inmueble[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [retryToken, setRetryToken] = useState(0)

    // El form sigue a la URL (back/forward, enlaces compartidos)
    useEffect(() => {
        setForm(searchToForm(search))
    }, [search])

    // La búsqueda se dispara desde la URL, no desde el form. Sin filtros se
    // pide el catálogo completo, así que la página nunca aparece vacía de más.
    const hasFilters = Object.values(search).some(v => v != null && v !== "")

    useEffect(() => {
        let cancelled = false
        setIsLoading(true)
        setError(null)

        const fetchData = async () => {
            const result = await ApiEndpoints.v1.inmuebles.list(search)
            if (cancelled) return
            setIsLoading(false)
            if (!result.isSuccess) {
                setError("Error al realizar la búsqueda.")
                return
            }
            setResults(result.value)
        }
        void fetchData()

        return () => {
            cancelled = true
        }
    }, [search, retryToken])

    const onBuscar = (e: FormEvent) => {
        e.preventDefault()
        navigate({ to: "/inmuebles", search: formToSearch(form) })
    }

    const onLimpiar = () => {
        navigate({ to: "/inmuebles", search: {} })
    }

    const set = (key: keyof FormState) =>
        (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
            setForm(f => ({ ...f, [key]: e.target.value }))

    return (
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
            <PageHeader
                eyebrow="Catálogo"
                title="Inmuebles"
                description="Explora todas las propiedades publicadas y filtra por texto, ubicación, tipo, precio o superficie."
            />

            <Card className="p-4 sm:p-6">
                <form onSubmit={onBuscar}>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                        <Field label="Texto libre (título, descripción, ubicación)" className="md:col-span-2">
                            <Input
                                type="text"
                                value={form.q}
                                onChange={set("q")}
                                placeholder="p.ej. jardín, centro, patio..."
                                leadingIcon={<SearchIcon size={16} />}
                            />
                        </Field>

                        <Field label="Tipo">
                            <Select value={form.tipo} onChange={set("tipo")}>
                                <option value="">Todos</option>
                                <option value="casa">Casa</option>
                                <option value="terreno">Terreno</option>
                                <option value="otro">Otro</option>
                            </Select>
                        </Field>

                        <Field label="Contrato">
                            <Select value={form.contrato} onChange={set("contrato")}>
                                <option value="">Todos</option>
                                <option value="venta">Venta</option>
                                <option value="renta">Renta</option>
                            </Select>
                        </Field>

                        <Field label="Estado">
                            <Select value={form.estado} onChange={set("estado")}>
                                <option value="">Todos</option>
                                {ESTADOS_MEXICO.map(e => <option key={e} value={e}>{e}</option>)}
                            </Select>
                        </Field>

                        <Field label="Municipio">
                            <Input
                                type="text"
                                value={form.municipio}
                                onChange={set("municipio")}
                                placeholder="p.ej. Querétaro"
                            />
                        </Field>

                        <Field label="Precio mín. (MXN)">
                            <Input
                                type="number" min="0" step="any"
                                value={form.precioMin}
                                onChange={set("precioMin")}
                                placeholder="1,500,000"
                            />
                        </Field>

                        <Field label="Precio máx. (MXN)">
                            <Input
                                type="number" min="0" step="any"
                                value={form.precioMax}
                                onChange={set("precioMax")}
                                placeholder="3,000,000"
                            />
                        </Field>

                        <Field label="Área mín. (m²)">
                            <Input
                                type="number" min="0" step="any"
                                value={form.areaMin}
                                onChange={set("areaMin")}
                                placeholder="100"
                            />
                        </Field>

                        <Field label="Área máx. (m²)">
                            <Input
                                type="number" min="0" step="any"
                                value={form.areaMax}
                                onChange={set("areaMax")}
                                placeholder="500"
                            />
                        </Field>
                    </div>

                    <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button type="button" variant="secondary" onClick={onLimpiar}>
                            Limpiar filtros
                        </Button>
                        <Button type="submit" leftIcon={<SearchIcon size={16} />}>
                            Buscar inmuebles
                        </Button>
                    </div>
                </form>
            </Card>

            <section id="resultados" className="py-8">
                {isLoading && <CardGridSkeleton count={8} />}

                {!isLoading && error != null && (
                    <ErrorState
                        title="No pudimos realizar la búsqueda"
                        description={error}
                        action={
                            <Button variant="secondary" onClick={() => setRetryToken((value) => value + 1)}>
                                <RefreshIcon size={16} />
                                Reintentar
                            </Button>
                        }
                    />
                )}

                {!isLoading && error == null && hasFilters && results.length === 0 && (
                    <EmptyState
                        icon={<SearchIcon size={22} />}
                        title="No hay resultados"
                        description="No encontramos inmuebles con esos criterios. Prueba a ampliar los filtros."
                    />
                )}

                {!isLoading && error == null && !hasFilters && results.length === 0 && (
                    <EmptyState
                        icon={<BuildingIcon size={22} />}
                        title="No hay inmuebles publicados"
                        description="Cuando se publique una propiedad aparecerá en este catálogo."
                    />
                )}

                {!isLoading && error == null && results.length > 0 && (
                    <div className="space-y-5">
                        <p className="text-sm text-muted">
                            {results.length} {results.length === 1 ? "inmueble" : "inmuebles"}
                            {hasFilters ? " con los filtros aplicados" : " publicados"}
                        </p>
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                            {results.map((item) => (
                                <InmuebleCard inmueble={item} key={item.id} />
                            ))}
                        </div>
                    </div>
                )}
            </section>
        </main>
    )
}
