import { Link } from "@tanstack/react-router";
import type { Inmueble } from "@shared/schemas";
import { capitalizeString } from "@/lib/utils";
import imgNotFound from "@/assets/imgNotFound.jpg";
import { ChevronRightIcon } from "./icons";

const HEXAGON_COUNT = 9;

export function PropertyHexagonStrip({
    inmuebles,
    isLoading,
}: {
    inmuebles: Inmueble[];
    isLoading: boolean;
}) {
    const propertiesWithCover = inmuebles
        .filter((inmueble) => String(inmueble.publicacion.portada) !== "0")
        .slice(0, HEXAGON_COUNT);
    const secondRowCount = Math.min(Math.max(propertiesWithCover.length - 5, 0), 4);
    const gridPosition = (index: number, rowCount: number) => {
        const isSecondRow = index >= 5;
        const column = isSecondRow
            ? 7 - rowCount + (index - 5) * 2
            : 2 + index * 2;

        return {
            gridColumn: `${column} / span 2`,
            gridRow: isSecondRow ? 2 : 1,
        };
    };

    if (!isLoading && propertiesWithCover.length < 5) return null;

    return (
        <section
            aria-labelledby="property-hexagon-title"
            aria-busy={isLoading}
            className="border-t border-border bg-canvas py-10 sm:py-12"
        >
            <div className="mx-auto max-w-[88rem] px-4 sm:px-6 lg:px-8">
                <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-subtle">
                            Una mirada local
                        </p>
                        <h2
                            id="property-hexagon-title"
                            className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
                        >
                            Un vistazo a nuestros espacios
                        </h2>
                        <p className="mt-1 max-w-2xl text-sm text-muted">
                            Conoce algunas de las propiedades disponibles en Oaxaca.
                        </p>
                    </div>
                    <Link
                        to="/inmuebles"
                        className="group inline-flex w-fit items-center gap-1.5 rounded-lg text-sm font-semibold text-primary transition-colors hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                    >
                        Explorar catálogo
                        <ChevronRightIcon
                            size={16}
                            className="transition-transform group-hover:translate-x-0.5"
                        />
                    </Link>
                </div>

                <div
                    className="property-hexagon-scroll scrollbar-thin"
                    role="region"
                    aria-label="Galería de propiedades"
                    tabIndex={0}
                >
                    <div className="property-hexagon-grid">
                        {isLoading
                            ? Array.from({ length: HEXAGON_COUNT }, (_, index) => (
                                <div
                                    key={`skeleton-${index}`}
                                    aria-hidden="true"
                                    className={`property-hexagon property-hexagon-skeleton${index >= 5 ? " property-hexagon-offset" : ""}`}
                                    style={gridPosition(index, 4)}
                                />
                            ))
                            : propertiesWithCover.map((inmueble, index) => {
                                const title =
                                    inmueble.publicacion.titulo.trim() ||
                                    `${capitalizeString(inmueble.tipo)} en ${inmueble.municipio}`;
                                const location = `${capitalizeString(inmueble.tipo)} · ${inmueble.municipio}`;

                                return (
                                    <Link
                                        key={String(inmueble.id)}
                                        to={`/inmuebles/${inmueble.id}`}
                                        aria-label={`Ver ${title}, en ${inmueble.municipio}`}
                                        className={`property-hexagon group${index >= 5 ? " property-hexagon-offset" : ""}`}
                                        style={gridPosition(index, secondRowCount)}
                                    >
                                        <img
                                            src={`/api/v1/uploads/${inmueble.publicacion.portada}`}
                                            alt=""
                                            loading="lazy"
                                            decoding="async"
                                            className="property-hexagon-image"
                                            onError={({ currentTarget }) => {
                                                currentTarget.onerror = null;
                                                currentTarget.src = imgNotFound;
                                            }}
                                        />
                                        <span className="property-hexagon-scrim" aria-hidden="true" />
                                        <span className="property-hexagon-caption">
                                            <span className="line-clamp-1">{location}</span>
                                        </span>
                                    </Link>
                                );
                            })}
                    </div>
                </div>

                <p className="mt-3 text-center text-xs text-muted sm:hidden">
                    Desliza para ver más propiedades
                </p>
            </div>
        </section>
    );
}
