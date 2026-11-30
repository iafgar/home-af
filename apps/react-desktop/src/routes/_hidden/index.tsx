import { createFileRoute, Link } from '@tanstack/react-router'
import portada from '@/assets/portada.jpg';
import { useEffect, useState } from 'react';
import { ApiEndpoints } from '@/lib/api';
import type { Inmueble } from '@shared/schemas';
import { InmuebleCard } from '@/components/inmueble-card';
import { PageHeader } from '@/components/ui/page-header';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-styles';
import { Badge } from '@/components/ui/badge';
import {
  BuildingIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  RefreshIcon,
  SearchIcon,
} from '@/components/icons';

const PAGE_SIZE = 6;
const MAX_FEATURED = 10;

export const Route = createFileRoute('/_hidden/')({
  component: RouteComponent,
})

function RouteComponent() {
  const [data, setData] = useState<Inmueble[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const [page, setPage] = useState(0);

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

  // Los ~10 más recientes, paginados de 6 en 6 (2 filas × 3 columnas).
  const latest = data.slice(0, MAX_FEATURED);
  const pageCount = Math.max(1, Math.ceil(latest.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const visible = latest.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  return (
    <main className="animate-fade-in">
      <section id="banner" className="relative isolate overflow-hidden">
        <img
          src={portada}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-brand/85 via-brand/50 to-brand/10"
          aria-hidden="true"
        />
        <div className="relative mx-auto flex min-h-[420px] max-w-7xl flex-col justify-center px-4 py-20 sm:px-6 lg:min-h-[500px] lg:px-8">
          <Badge tone="primary" className="w-fit border-white/15 bg-white/10 text-white backdrop-blur">
            Asesores inmobiliarios
          </Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.05] text-white sm:text-5xl lg:text-6xl">
            Encuentra el lugar donde empezar tu próxima historia.
          </h1>
          <p className="mt-4 max-w-xl text-base text-white/85 sm:text-lg">
            Casas y terrenos seleccionados en venta y renta. Explora el catálogo o busca con
            filtros precisos.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#listadoInmuebles" className={buttonVariants({ size: "lg" })}>
              Ver inmuebles
            </a>
            <Link
              to="/inmuebles"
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
          title="Últimos inmuebles"
          description="Las propiedades recientemente."
          actions={
            !isLoading && error == null ? (
              <>
                <Badge tone="neutral">
                  {latest.length} {latest.length === 1 ? "propiedad" : "propiedades"}
                </Badge>
                {pageCount > 1 && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="icon"
                      onClick={() => setPage((value) => Math.max(0, value - 1))}
                      disabled={currentPage === 0}
                      aria-label="Ver inmuebles anteriores"
                    >
                      <ChevronLeftIcon size={17} />
                    </Button>
                    <span className="min-w-12 text-center text-xs font-medium text-muted">
                      {currentPage + 1} / {pageCount}
                    </span>
                    <Button
                      variant="secondary"
                      size="icon"
                      onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}
                      disabled={currentPage >= pageCount - 1}
                      aria-label="Ver más inmuebles"
                    >
                      <ChevronRightIcon size={17} />
                    </Button>
                  </div>
                )}
                <Link to="/inmuebles" className={buttonVariants({ variant: "ghost" })}>
                  Ver todos
                </Link>
              </>
            ) : undefined
          }
        />

        {isLoading ? (
          <CardGridSkeleton count={PAGE_SIZE} />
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
        ) : latest.length === 0 ? (
          <EmptyState
            icon={<BuildingIcon size={22} />}
            title="Todavía no hay inmuebles publicados"
            description="Cuando un asesor publique una propiedad aparecerá aquí."
          />
        ) : (
          <div
            key={currentPage}
            className="grid animate-fade-in grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {visible.map((item) => (
              <InmuebleCard inmueble={item} key={item.id} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
