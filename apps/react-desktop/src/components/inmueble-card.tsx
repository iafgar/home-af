import { Link } from '@tanstack/react-router';
import type { Inmueble } from '@shared/schemas';
import { capitalizeString, formatMetric, formatMoney } from '@/lib/utils';
import imgNotFound from '@/assets/imgNotFound.jpg';
import { MapPinIcon, RulerIcon } from './icons';
import { Badge } from './ui/badge';

// Tarjeta de inmueble para grillas de resultados.
// La usan la página pública (homepage) y el buscador.
export function InmuebleCard({ inmueble }: { inmueble: Inmueble }) {
    const isRenta = inmueble.contrato === "renta";
    const titulo = inmueble.publicacion.titulo?.trim();

    return (
        <Link
            to={`/inmuebles/${inmueble.id}`}
            className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
            <article className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-border-strong hover:shadow-xl">
                <div className="relative aspect-[4/3] overflow-hidden bg-surface-muted">
                    <img
                        src={`/api/v1/uploads/${inmueble.publicacion.portada}`}
                        alt={titulo || `Inmueble ${inmueble.tipo} en ${inmueble.municipio}`}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                        onError={({ currentTarget }) => {
                            currentTarget.onerror = null;
                            currentTarget.src = imgNotFound;
                        }}
                    />
                    <div
                        className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/5"
                        aria-hidden="true"
                    />

                    <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
                        <Badge
                            tone={isRenta ? "accent" : "success"}
                            className="backdrop-blur-sm shadow-sm"
                        >
                            {capitalizeString(inmueble.contrato)}
                        </Badge>
                        <Badge
                            tone="neutral"
                            className="border-white/20 bg-black/35 text-white backdrop-blur-sm"
                        >
                            {capitalizeString(inmueble.tipo)}
                        </Badge>
                    </div>

                    <div className="absolute inset-x-0 bottom-0 p-4">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/70">
                            Precio
                        </p>
                        <p className="font-display text-2xl font-semibold text-white drop-shadow-sm">
                            {formatMoney(inmueble.precio00 / 100)}
                        </p>
                    </div>
                </div>

                <div className="flex flex-1 flex-col gap-3 p-4">
                    <div>
                        <h3 className="line-clamp-1 font-medium text-foreground">
                            {titulo || `Inmueble en ${capitalizeString(inmueble.tipo)}`}
                        </h3>
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                            <MapPinIcon size={15} className="shrink-0 text-subtle" />
                            <span className="line-clamp-1">
                                {inmueble.asentamiento}, {inmueble.municipio}
                            </span>
                        </p>
                    </div>

                    <div className="mt-auto flex items-center justify-between border-t border-border pt-3 text-xs text-subtle">
                        <span className="inline-flex items-center gap-1.5">
                            <RulerIcon size={14} />
                            {formatMetric(inmueble.area00)}
                        </span>
                        <span className="line-clamp-1">{inmueble.estado}</span>
                    </div>
                </div>
            </article>
        </Link>
    );
}
