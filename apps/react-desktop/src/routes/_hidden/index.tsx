import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import portada from '@/assets/portada.jpg';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ApiEndpoints } from '@/lib/api';
import type { Inmueble, InmuebleSearch } from '@shared/schemas';
import { cn } from '@/lib/utils';
import { InmuebleCard } from '@/components/inmueble-card';
import { PageHeader } from '@/components/ui/page-header';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-styles';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import {
  BuildingIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HomeIcon,
  MailIcon,
  MapPinIcon,
  RefreshIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TagIcon,
  UsersIcon,
} from '@/components/icons';

const PAGE_SIZE = 6;
const MAX_FEATURED = 10;

export const Route = createFileRoute('/_hidden/')({
  component: RouteComponent,
})

function RouteComponent() {
  const navigate = useNavigate();
  const [data, setData] = useState<Inmueble[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const [page, setPage] = useState(0);

  // Búsqueda rápida del hero: mismos filtros que el catálogo.
  const [q, setQ] = useState("");
  const [tipo, setTipo] = useState("");
  const [contrato, setContrato] = useState("");

  const onBuscar = (event: FormEvent) => {
    event.preventDefault();
    const search: InmuebleSearch = {};
    if (q.trim() !== "") search.q = q.trim();
    if (tipo !== "") search.tipo = tipo as InmuebleSearch["tipo"];
    if (contrato !== "") search.contrato = contrato as InmuebleSearch["contrato"];
    navigate({ to: "/inmuebles", search });
  };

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

  const countBy = (propertyType: Inmueble["tipo"], contract?: Inmueble["contrato"]) =>
    data.filter(
      (item) => item.tipo === propertyType && (contract == null || item.contrato === contract),
    ).length;

  const categorias: {
    label: string;
    description: string;
    count: number;
    search: InmuebleSearch;
    icon: ReactNode;
    tone: string;
  }[] = [
    {
      label: "Casas en venta",
      description: "Propiedades listas para escriturar.",
      count: countBy("casa", "venta"),
      search: { tipo: "casa", contrato: "venta" },
      icon: <HomeIcon size={22} />,
      tone: "bg-success-soft text-success-foreground",
    },
    {
      label: "Casas en renta",
      description: "Opciones para mudarte pronto.",
      count: countBy("casa", "renta"),
      search: { tipo: "casa", contrato: "renta" },
      icon: <TagIcon size={22} />,
      tone: "bg-accent-soft text-accent",
    },
    {
      label: "Terrenos",
      description: "Espacios para construir o invertir.",
      count: countBy("terreno"),
      search: { tipo: "terreno" },
      icon: <MapPinIcon size={22} />,
      tone: "bg-info-soft text-info-foreground",
    },
  ];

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
          <form
            onSubmit={onBuscar}
            className="mt-8 grid w-full max-w-3xl gap-2 rounded-2xl border border-white/20 bg-white/10 p-2 backdrop-blur-md sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto]"
          >
            <Input
              type="search"
              aria-label="Ubicación, colonia o palabra clave"
              placeholder="Municipio, colonia o palabra clave"
              leadingIcon={<SearchIcon size={16} />}
              value={q}
              onChange={(event) => setQ(event.target.value)}
            />
            <Select
              aria-label="Tipo de inmueble"
              value={tipo}
              onChange={(event) => setTipo(event.target.value)}
            >
              <option value="">Tipo de inmueble</option>
              <option value="casa">Casa</option>
              <option value="terreno">Terreno</option>
              <option value="otro">Otro</option>
            </Select>
            <Select
              aria-label="Contrato"
              value={contrato}
              onChange={(event) => setContrato(event.target.value)}
            >
              <option value="">Venta o renta</option>
              <option value="venta">Venta</option>
              <option value="renta">Renta</option>
            </Select>
            <Button type="submit" leftIcon={<SearchIcon size={16} />}>
              Buscar
            </Button>
          </form>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/75">
            <span className="inline-flex items-center gap-1.5">
              <MapPinIcon size={15} />
              Oaxaca y zona conurbada
            </span>
            <span className="inline-flex items-center gap-1.5">
              <HomeIcon size={15} />
              Casas y terrenos
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheckIcon size={15} />
              Asesoría personalizada
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="mb-5 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
            Explora
          </p>
          <h2 className="mt-1 font-display text-2xl text-foreground">¿Qué estás buscando?</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categorias.map((categoria) => (
            <Link
              key={categoria.label}
              to="/inmuebles"
              search={categoria.search}
              className="group flex items-start gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md"
            >
              <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-xl", categoria.tone)}>
                {categoria.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-display text-lg text-foreground">{categoria.label}</span>
                  <ChevronRightIcon
                    size={16}
                    className="shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </span>
                <span className="mt-1 block text-sm text-muted">{categoria.description}</span>
                <span className="mt-2 block text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                  {isLoading
                    ? "Cargando…"
                    : error != null
                      ? "Explorar"
                      : `${categoria.count} ${categoria.count === 1 ? "propiedad" : "propiedades"}`}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section id="listadoInmuebles" className="mx-auto w-full max-w-7xl px-4 pb-12 pt-10 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Catálogo"
          title="Últimos inmuebles"
          description="Las propiedades publicadas más recientemente."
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

      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl bg-brand px-6 py-10 text-sidebar-foreground sm:px-10">
          <div
            className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-primary/20 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 right-24 size-56 rounded-full bg-accent/20 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sidebar-muted">
                Vende o renta
              </p>
              <h2 className="mt-1 font-display text-2xl text-white sm:text-3xl">
                ¿Tienes una propiedad para vender o rentar?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-sidebar-muted">
                Te ayudamos a prepararla, publicarla y encontrar al mejor candidato.
              </p>
            </div>
            <a
              href="mailto:contacto@home-af.local"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-medium text-brand shadow-sm transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-brand"
            >
              <MailIcon size={17} />
              Contáctanos
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
