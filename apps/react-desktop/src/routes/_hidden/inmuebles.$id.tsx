import { ApiEndpoints } from '@/lib/api';
import { type Inmueble } from '@shared/schemas';
import imgNotFound from '@/assets/imgNotFound.jpg';
import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState, type ReactNode } from 'react';
import { Carousel } from '@/components/carousel';
import { cn, formatMetric, formatMoney, capitalizeString } from '@/lib/utils';
import { SimpleTable } from '@/components/simple-table';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button-styles';
import {
  ArrowLeftIcon,
  BathIcon,
  BedIcon,
  CarIcon,
  HomeIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  RulerIcon,
  TagIcon,
  UserIcon,
} from '@/components/icons';

const FEATURE_TONE_RULES: { pattern: RegExp; tone: BadgeTone }[] = [
  { pattern: /piscina|alberca|agua|luz|servicios|pavimentad|vialidad/i, tone: "info" },
  { pattern: /jardín|jardin|terraza|patio|verde|naturaleza|campestre|árbol|arbol/i, tone: "success" },
  { pattern: /vista|panorámic|panoramic|inversión|inversion|oportunidad/i, tone: "accent" },
  { pattern: /cocina|remodelad|integral|acceso/i, tone: "warning" },
];

const formatMeters = (value: number) =>
  `${(value / 100).toLocaleString("es-MX")} m`;

function featureTone(feature: string): BadgeTone {
  return FEATURE_TONE_RULES.find(({ pattern }) => pattern.test(feature))?.tone ?? "neutral";
}

function buildFeatures(inmueble: Inmueble): string[] {
  const features = [...inmueble.keywords];

  if ((inmueble.num_piscinas ?? 0) > 0 && !features.some((f) => /piscina|alberca/i.test(f))) {
    features.unshift(inmueble.num_piscinas === 1 ? "Piscina" : `${inmueble.num_piscinas} piscinas`);
  }
  if (inmueble.tipo === "terreno" && inmueble.regimen_propiedad) {
    const regimen = inmueble.regimen_propiedad.toLowerCase();
    features.push(regimen === "privada" || regimen === "ejidal" ? `Propiedad ${regimen}` : `Régimen ${regimen}`);
  }

  const seen = new Set<string>();
  return features
    .map((feature) => feature.trim())
    .filter((feature) => {
      if (feature === "") return false;
      const key = feature.toLocaleLowerCase("es-MX");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8)
    .map(capitalizeString);
}

function SectionEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
      {children}
    </p>
  );
}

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
            <Link to="/inmuebles" className={buttonVariants({ variant: "secondary" })}>
              <ArrowLeftIcon size={16} />
              Volver a inmuebles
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
    if (inmueble.metros_frente00 != null) masDetalles.push({ label: "Metros de frente", value: formatMeters(inmueble.metros_frente00) });
    if (inmueble.metros_fondo00 != null) masDetalles.push({ label: "Metros de fondo", value: formatMeters(inmueble.metros_fondo00) });
  }

  const contacto = inmueble.publicacion.contacto;
  const hasContacto = Boolean(contacto.nombre || contacto.email || contacto.telefono);

  const features = buildFeatures(inmueble);
  const statItems: { label: string; value: string; icon: ReactNode; tone: string }[] = [
    {
      label: "Área",
      value: formatMetric(inmueble.area00),
      icon: <RulerIcon size={14} />,
      tone: "bg-primary-soft text-primary",
    },
  ];

  if (inmueble.tipo === "casa") {
    statItems.push(
      {
        label: "Recámaras",
        value: inmueble.num_recamaras?.toString() ?? "—",
        icon: <BedIcon size={14} />,
        tone: "bg-info-soft text-info-foreground",
      },
      {
        label: "Baños",
        value: inmueble.num_banos?.toString() ?? "—",
        icon: <BathIcon size={14} />,
        tone: "bg-accent-soft text-accent",
      },
      {
        label: "Cocheras",
        value: inmueble.num_cocheras?.toString() ?? "—",
        icon: <CarIcon size={14} />,
        tone: "bg-warning-soft text-warning-foreground",
      },
    );
  } else if (inmueble.tipo === "terreno") {
    statItems.push(
      {
        label: "Frente",
        value: inmueble.metros_frente00 != null ? formatMeters(inmueble.metros_frente00) : "—",
        icon: <RulerIcon size={14} />,
        tone: "bg-info-soft text-info-foreground",
      },
      {
        label: "Fondo",
        value: inmueble.metros_fondo00 != null ? formatMeters(inmueble.metros_fondo00) : "—",
        icon: <RulerIcon size={14} />,
        tone: "bg-success-soft text-success-foreground",
      },
      {
        label: "Uso de suelo",
        value: inmueble.uso_suelo ?? "—",
        icon: <TagIcon size={14} />,
        tone: "bg-warning-soft text-warning-foreground",
      },
    );
  } else {
    statItems.push(
      {
        label: "Tipo",
        value: capitalizeString(inmueble.tipo),
        icon: <HomeIcon size={14} />,
        tone: "bg-info-soft text-info-foreground",
      },
      {
        label: "Estado",
        value: inmueble.estado,
        icon: <MapPinIcon size={14} />,
        tone: "bg-accent-soft text-accent",
      },
      {
        label: "Municipio",
        value: inmueble.municipio,
        icon: <MapPinIcon size={14} />,
        tone: "bg-success-soft text-success-foreground",
      },
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
      <Link
        to="/inmuebles"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeftIcon size={16} />
        Volver a inmuebles
      </Link>

      {/* Portada */}
      <div className="relative mt-4 overflow-hidden rounded-2xl border border-border bg-surface-muted shadow-sm">
        <img
          src={`/api/v1/uploads/${inmueble.publicacion.portada}`}
          alt={titulo}
          className="h-[340px] w-full object-cover sm:h-[440px] lg:h-[560px]"
          onError={({ currentTarget }) => {
            currentTarget.onerror = null;
            currentTarget.src = imgNotFound;
          }}
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/5"
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 top-0 flex flex-wrap gap-2 p-4 sm:p-5">
          <Badge
            tone={inmueble.contrato === "renta" ? "accent" : "success"}
            className="shadow-sm backdrop-blur-sm"
          >
            {capitalizeString(inmueble.contrato)}
          </Badge>
          <Badge tone="overlay">
            {capitalizeString(inmueble.tipo)}
          </Badge>
        </div>
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 lg:p-10">
          <h1 className="max-w-4xl font-display text-3xl leading-tight text-white sm:text-4xl lg:text-5xl">
            {titulo}
          </h1>
          <p className="mt-2 flex items-center gap-2 text-sm text-white/80 sm:text-base">
            <MapPinIcon size={16} className="shrink-0" />
            {inmueble.tipo_asentamiento} {inmueble.asentamiento}, {inmueble.municipio}, {inmueble.estado}
          </p>
        </div>
      </div>

      {/* Resumen */}
      <Card className="mt-6 overflow-hidden">
        <div className="flex flex-col lg:flex-row">
          <div className="flex items-center gap-4 border-b border-border p-5 sm:p-6 lg:w-80 lg:shrink-0 lg:border-b-0 lg:border-r">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <TagIcon size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-subtle">
                Precio
              </p>
              <p className="mt-1 flex items-baseline gap-1 font-display text-3xl font-semibold text-foreground">
                <span className="truncate">{formatMoney(inmueble.precio00 / 100)}</span>
                {inmueble.contrato === "renta" && (
                  <span className="text-sm font-medium text-muted">/mes</span>
                )}
              </p>
              <Badge
                tone={inmueble.contrato === "renta" ? "accent" : "success"}
                className="mt-2"
              >
                {capitalizeString(inmueble.contrato)}
              </Badge>
            </div>
          </div>

          <dl className="grid flex-1 grid-cols-2 sm:grid-cols-4">
            {statItems.map((stat, index) => (
              <div
                key={stat.label}
                className={cn(
                  "p-4 sm:p-5",
                  index % 2 === 1 && "border-l border-border",
                  index >= 2 && "border-t border-border sm:border-t-0",
                  index > 0 && "sm:border-l sm:border-border",
                )}
              >
                <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-subtle">
                  <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-md", stat.tone)}>
                    {stat.icon}
                  </span>
                  <span className="truncate">{stat.label}</span>
                </dt>
                <dd className="mt-2 truncate text-lg font-semibold text-foreground">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>

      {features.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {features.map((feature) => (
            <Badge key={feature} tone={featureTone(feature)}>
              {feature}
            </Badge>
          ))}
        </div>
      )}

      {inmueble.publicacion.descripcion && (
        <section className="mt-10 max-w-3xl">
          <SectionEyebrow>Descripción</SectionEyebrow>
          <h2 className="mt-1 font-display text-2xl text-foreground">Sobre este inmueble</h2>
          <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-muted">
            {inmueble.publicacion.descripcion}
          </p>
        </section>
      )}

      {carouselSlides.length > 0 && (
        <section className="py-10">
          <div className="mb-4 text-center">
            <SectionEyebrow>Galería</SectionEyebrow>
            <h2 className="mt-1 font-display text-2xl text-foreground">Recorre la propiedad</h2>
          </div>
          <Carousel slides={carouselSlides} />
        </section>
      )}

      <section className="grid gap-6 py-4 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <SectionEyebrow>Ubicación</SectionEyebrow>
          <h2 className="mb-4 mt-1 font-display text-xl text-foreground">Detalles del inmueble</h2>
          <SimpleTable rows={inmuebleDetalles} />
        </Card>

        <Card className="p-5 sm:p-6">
          <SectionEyebrow>
            {inmueble.tipo === "casa"
              ? "Espacios"
              : inmueble.tipo === "terreno"
                ? "Superficie"
                : "Características"}
          </SectionEyebrow>
          <h2 className="mb-4 mt-1 font-display text-xl text-foreground">
            {inmueble.tipo === "casa"
              ? "Detalles de la casa"
              : inmueble.tipo === "terreno"
                ? "Detalles del terreno"
                : "Más detalles"}
          </h2>
          <SimpleTable rows={masDetalles} />
        </Card>
      </section>

      <section className="pb-8">
        <div className="overflow-hidden rounded-xl border border-primary/20 bg-primary-soft/40 shadow-sm">
          <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.3fr_1fr] lg:items-center">
            <div>
              <SectionEyebrow>Contacto</SectionEyebrow>
              <h2 className="mt-1 font-display text-2xl text-foreground">¿Te interesa este inmueble?</h2>
              {hasContacto ? (
                <>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
                    {contacto.nombre
                      ? `Habla con ${contacto.nombre} para agendar una visita o resolver tus dudas.`
                      : "Agenda una visita o resuelve tus dudas con el asesor de esta propiedad."}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {contacto.telefono && (
                      <a href={`tel:${contacto.telefono}`} className={buttonVariants({ size: "md" })}>
                        <PhoneIcon size={16} />
                        Llamar
                      </a>
                    )}
                    {contacto.email && (
                      <a href={`mailto:${contacto.email}`} className={buttonVariants({ variant: "secondary" })}>
                        <MailIcon size={16} />
                        Enviar correo
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <p className="mt-3 rounded-lg border border-dashed border-border bg-surface/60 px-4 py-6 text-sm text-muted">
                  Este inmueble no tiene datos de contacto publicados.
                </p>
              )}
            </div>

            {hasContacto && (
              <div className="rounded-xl border border-border bg-surface p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-subtle">
                  Datos de contacto
                </p>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {contacto.nombre && (
                    <li className="flex items-center gap-2.5 text-foreground">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                        <UserIcon size={14} />
                      </span>
                      {contacto.nombre}
                    </li>
                  )}
                  {contacto.email && (
                    <li>
                      <a
                        href={`mailto:${contacto.email}`}
                        className="flex items-center gap-2.5 text-foreground transition-colors hover:text-primary"
                      >
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                          <MailIcon size={14} />
                        </span>
                        <span className="break-all">{contacto.email}</span>
                      </a>
                    </li>
                  )}
                  {contacto.telefono && (
                    <li>
                      <a
                        href={`tel:${contacto.telefono}`}
                        className="flex items-center gap-2.5 text-foreground transition-colors hover:text-primary"
                      >
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                          <PhoneIcon size={14} />
                        </span>
                        {contacto.telefono}
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
