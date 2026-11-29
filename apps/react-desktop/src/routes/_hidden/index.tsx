import { createFileRoute, Link } from '@tanstack/react-router'
import banner from '@/assets/banner.jpg';
import { useEffect, useState } from 'react';
import { ApiEndpoints } from '@/lib/api';
import type { Inmueble } from '@shared/schemas';
import { InmuebleCard } from '@/components/inmueble-card';
import { PageHeader } from '@/components/ui/page-header';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button-styles';
import { Badge } from '@/components/ui/badge';
import { BuildingIcon, RefreshIcon, SearchIcon } from '@/components/icons';

export const Route = createFileRoute('/_hidden/')({
  component: RouteComponent,
})

function RouteComponent() {
  const [data, setData] = useState<Inmueble[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);

  // list() es público puro: nunca envía la sesión, así que el homepage
  // siempre muestra solo inmuebles publicados.
  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      const result = await ApiEndpoints.v1.inmuebles.list();
      if (cancelled) return;
      setIsLoading(false);
      if (!result.isSuccess) {
        setError("No se pudieron cargar los inmuebles.");
        return;
      }
      setData(result.value);
    };

    void fetchData();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const reload = () => {
    setIsLoading(true);
    setError(null);
    setReloadToken((value) => value + 1);
  };

  return (
    <main className="animate-fade-in">
      <section id="banner" className="relative isolate overflow-hidden">
        <img
          src={banner}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-brand/80 via-brand/45 to-brand/5"
          aria-hidden="true"
        />
        <div className="relative mx-auto flex min-h-[420px] max-w-7xl flex-col justify-center px-4 py-20 sm:px-6 lg:min-h-[500px] lg:px-8">
          <Badge tone="primary" className="w-fit border-white/15 bg-white/10 text-white backdrop-blur">
            Asesores inmobiliarios
          </Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.05] text-white sm:text-5xl lg:text-6xl">
            Encuentra el lugar donde empieza tu próxima historia.
          </h1>
          <p className="mt-4 max-w-xl text-base text-white/80 sm:text-lg">
            Casas y terrenos seleccionados en venta y renta. Explora el catálogo o busca con
            filtros precisos.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#listadoInmuebles" className={buttonVariants({ size: "lg" })}>
              Ver inmuebles
            </a>
            <Link
              to="/buscador"
              className={buttonVariants({ variant: "outline", size: "lg", className: "border-white/30 bg-white/5 text-white hover:bg-white/10" })}
            >
              <SearchIcon size={17} />
              Buscar
            </Link>
          </div>
        </div>
      </section>

      <section id="listadoInmuebles" className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Catálogo"
          title="Inmuebles disponibles"
          description="Una selección de propiedades publicadas por nuestros asesores."
          actions={
            !isLoading && error == null ? (
              <Badge tone="neutral">
                {data.length} {data.length === 1 ? "propiedad" : "propiedades"}
              </Badge>
            ) : undefined
          }
        />

        {isLoading ? (
          <CardGridSkeleton count={8} />
        ) : error != null ? (
          <ErrorState
            title="No pudimos cargar el catálogo"
            description={error}
            action={
              <button type="button" onClick={reload} className={buttonVariants({ variant: "secondary" })}>
                <RefreshIcon size={16} />
                Reintentar
              </button>
            }
          />
        ) : data.length === 0 ? (
          <EmptyState
            icon={<BuildingIcon size={22} />}
            title="Todavía no hay inmuebles publicados"
            description="Cuando un asesor publique una propiedad aparecerá aquí."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {data.map((item) => (
              <InmuebleCard inmueble={item} key={item.id} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
