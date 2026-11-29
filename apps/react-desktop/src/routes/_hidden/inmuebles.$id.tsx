import { ApiEndpoints } from '@/lib/api';
import { type Inmueble } from '@shared/schemas';
import imgNotFound from '@/assets/imgNotFound.jpg';
import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react';
import { Carousel } from '@/components/carousel';
import { formatMetric, formatMoney, capitalizeString } from '@/lib/utils';
import { SimpleTable } from '@/components/simple-table';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button-styles';
import {
  ArrowLeftIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  RulerIcon,
  TagIcon,
  UserIcon,
} from '@/components/icons';

export const Route = createFileRoute('/_hidden/inmuebles/$id')({
  component: RouteComponent,
})

function RouteComponent() {
  const { id } = Route.useParams();
  const [inmueble, setInmueble] = useState<Inmueble | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      const result = await ApiEndpoints.v1.inmuebles.get(id);
      if (cancelled) return;
      setIsLoading(false);
      if (!result.isSuccess) {
        setError("No pudimos cargar la información de este inmueble.");
        return;
      }
      setInmueble(result.value);
    }

    void fetchData();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (isLoading) return <DetailSkeleton />;

  if (error != null || inmueble == null) {
    return (
      <main className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <ErrorState
          title="Inmueble no disponible"
          description={error ?? "El inmueble que buscas no existe o ya no está publicado."}
          action={
            <Link to="/buscador" className={buttonVariants({ variant: "secondary" })}>
              <ArrowLeftIcon size={16} />
              Volver al buscador
            </Link>
          }
        />
      </main>
    );
  }

  const carouselSlides = inmueble.publicacion.carrusel
    .filter((slide) => slide.imagen_id)
    .map((slide) => ({
      src: `/api/v1/uploads/${slide.imagen_id}`,
      caption: slide.caption,
    }));

  const titulo = inmueble.publicacion.titulo?.trim() || `Inmueble en ${capitalizeString(inmueble.tipo)}`;

  const inmuebleDetalles = [
    { label: "Tipo", value: capitalizeString(inmueble.tipo) },
    { label: "Contrato", value: capitalizeString(inmueble.contrato) },
    { label: "Estado", value: inmueble.estado },
    { label: "Municipio", value: inmueble.municipio },
    { label: "Tipo de asentamiento", value: inmueble.tipo_asentamiento },
    { label: "Asentamiento", value: inmueble.asentamiento },
    { label: "Código postal", value: inmueble.codigo_postal },
    { label: "Número exterior", value: inmueble.num_exterior },
    { label: "Número interior", value: inmueble.num_interior },
  ];

  const masDetalles: { label: string; value: number | string | undefined }[] = [];

  if (inmueble.tipo === "casa") {
    if (inmueble.metros_construidos00 != null) masDetalles.push({ label: "Metros construidos", value: formatMetric(inmueble.metros_construidos00) });
    masDetalles.push({ label: "Núm. áreas", value: inmueble.num_areas });
    masDetalles.push({ label: "Núm. recámaras", value: inmueble.num_recamaras });
    masDetalles.push({ label: "Núm. baños", value: inmueble.num_banos });
    masDetalles.push({ label: "Núm. cocheras", value: inmueble.num_cocheras });
    if (inmueble.num_piscinas != null) {
      if (inmueble.num_piscinas === 1) masDetalles.push({ label: "Piscina", value: "Sí" });
      else if (inmueble.num_piscinas > 1) masDetalles.push({ label: "Núm. piscinas", value: inmueble.num_piscinas });
    }
  } else if (inmueble.tipo === "terreno") {
    if (inmueble.regimen_propiedad != null) masDetalles.push({ label: "Régimen de propiedad", value: inmueble.regimen_propiedad });
    if (inmueble.uso_suelo != null) masDetalles.push({ label: "Uso del suelo", value: inmueble.uso_suelo });
    if (inmueble.metros_frente00 != null) masDetalles.push({ label: "Metros de frente", value: `${(inmueble.metros_frente00 / 100).toLocaleString("es-MX")} m` });
    if (inmueble.metros_fondo00 != null) masDetalles.push({ label: "Metros de fondo", value: `${(inmueble.metros_fondo00 / 100).toLocaleString("es-MX")} m` });
  }

  const contacto = inmueble.publicacion.contacto;
  const hasContacto = Boolean(contacto.nombre || contacto.email || contacto.telefono);

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
      <Link
        to="/buscador"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeftIcon size={16} />
        Volver al buscador
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-5 lg:items-start">
        {/* Portada */}
        <div className="relative overflow-hidden rounded-2xl border border-border bg-surface-muted shadow-sm lg:col-span-3">
          <img
            src={`/api/v1/uploads/${inmueble.publicacion.portada}`}
            alt={titulo}
            className="aspect-[4/3] h-full w-full object-cover lg:max-h-[560px]"
            onError={({ currentTarget }) => {
              currentTarget.onerror = null;
              currentTarget.src = imgNotFound;
            }}
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10"
            aria-hidden="true"
          />
          <div className="absolute inset-x-0 top-0 flex flex-wrap gap-2 p-4">
            <Badge
              tone={inmueble.contrato === "renta" ? "accent" : "success"}
              className="shadow-sm backdrop-blur-sm"
            >
              {capitalizeString(inmueble.contrato)}
            </Badge>
            <Badge tone="neutral" className="border-white/20 bg-black/35 text-white backdrop-blur-sm">
              {capitalizeString(inmueble.tipo)}
            </Badge>
          </div>
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
            <h1 className="max-w-3xl font-display text-3xl leading-tight text-white sm:text-4xl">
              {titulo}
            </h1>
            <p className="mt-2 flex items-center gap-2 text-sm text-white/80">
              <MapPinIcon size={16} className="shrink-0" />
              {inmueble.tipo_asentamiento} {inmueble.asentamiento}, {inmueble.municipio}, {inmueble.estado}
            </p>
            {inmueble.publicacion.descripcion && (
              <p className="mt-3 line-clamp-3 max-w-3xl text-sm leading-relaxed text-white/85">
                {inmueble.publicacion.descripcion}
              </p>
            )}
          </div>
        </div>

        {/* Resumen */}
        <div className="space-y-4 lg:col-span-2">
          <Card className="p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-subtle">
              Precio
            </p>
            <p className="mt-1 font-display text-4xl font-semibold text-foreground">
              {formatMoney(inmueble.precio00 / 100)}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-4">
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-subtle">
                  <RulerIcon size={13} />
                  Área
                </p>
                <p className="mt-1 text-lg font-semibold text-foreground">
                  {formatMetric(inmueble.area00)}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-subtle">
                  <TagIcon size={13} />
                  Contrato
                </p>
                <p className="mt-1 text-lg font-semibold text-foreground">
                  {capitalizeString(inmueble.contrato)}
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-base font-semibold text-foreground">Detalles del inmueble</h2>
            <SimpleTable rows={inmuebleDetalles} />
          </Card>
        </div>
      </div>

      {carouselSlides.length > 0 && (
        <section className="py-10">
          <h2 className="mb-4 text-center font-display text-2xl text-foreground">Galería</h2>
          <Carousel slides={carouselSlides} />
        </section>
      )}

      <section className="grid gap-6 py-4 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 font-display text-xl text-foreground">
            {inmueble.tipo === "casa"
              ? "Detalles de la casa"
              : inmueble.tipo === "terreno"
                ? "Detalles del terreno"
                : "Más detalles"}
          </h2>
          <SimpleTable rows={masDetalles} />
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 font-display text-xl text-foreground">Contacto</h2>
          {hasContacto ? (
            <ul className="space-y-3">
              {contacto.nombre && (
                <li className="flex items-center gap-3 rounded-lg border border-border bg-surface-muted/50 px-4 py-3">
                  <span className="flex size-9 items-center justify-center rounded-full bg-primary-soft text-primary">
                    <UserIcon size={17} />
                  </span>
                  <span className="text-sm text-foreground">{contacto.nombre}</span>
                </li>
              )}
              {contacto.email && (
                <li>
                  <a
                    href={`mailto:${contacto.email}`}
                    className="flex items-center gap-3 rounded-lg border border-border bg-surface-muted/50 px-4 py-3 transition-colors hover:border-border-strong hover:bg-surface-muted"
                  >
                    <span className="flex size-9 items-center justify-center rounded-full bg-primary-soft text-primary">
                      <MailIcon size={17} />
                    </span>
                    <span className="text-sm text-foreground">{contacto.email}</span>
                  </a>
                </li>
              )}
              {contacto.telefono && (
                <li>
                  <a
                    href={`tel:${contacto.telefono}`}
                    className="flex items-center gap-3 rounded-lg border border-border bg-surface-muted/50 px-4 py-3 transition-colors hover:border-border-strong hover:bg-surface-muted"
                  >
                    <span className="flex size-9 items-center justify-center rounded-full bg-primary-soft text-primary">
                      <PhoneIcon size={17} />
                    </span>
                    <span className="text-sm text-foreground">{contacto.telefono}</span>
                  </a>
                </li>
              )}
            </ul>
          ) : (
            <p className="rounded-lg border border-dashed border-border bg-surface-muted/40 px-4 py-8 text-center text-sm text-muted">
              Este inmueble no tiene datos de contacto publicados.
            </p>
          )}
        </Card>
      </section>
    </main>
  );
}
