import { InmuebleForm } from '@/components/inmueble-form';
import { useToast } from '@/lib/toast-context';
import { ApiEndpoints } from '@/lib/api';
import { type InmuebleInput } from '@shared/schemas';
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react';
import { FormSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button-styles';
import { ArrowLeftIcon, RefreshIcon } from '@/components/icons';

export const Route = createFileRoute(
  '/dash/_authenticated/inmuebles/editar/{-$id}',
)({
  component: RouteComponent,
})

function RouteComponent() {
  const { toast } = useToast();
  const router = useRouter();
  const { id } = Route.useParams();
  const [inmuebleData, setInmuebleData] = useState<InmuebleInput>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (id == null) return;
    let cancelled = false;

    const fetchInmuebleData = async () => {
      const data = await ApiEndpoints.v1.inmuebles.get(id);
      if (cancelled) return;
      setLoading(false);
      if (!data.isSuccess) {
        setError(data.error.message);
        toast({ variant: "error", message: "Ocurrió un error", description: data.error.message });
        return;
      }
      setInmuebleData(data.value);
    };

    void fetchInmuebleData();
    return () => {
      cancelled = true;
    };
  }, [id, reloadToken, toast]);

  const reload = () => {
    setLoading(true);
    setError(null);
    setReloadToken((value) => value + 1);
  };

  const onActualizar = async (inmueble: InmuebleInput) => {
    const data = await ApiEndpoints.v1.inmuebles.update(id, inmueble);
    if (!data.isSuccess) {
      toast({
        variant: "error",
        message: "No se pudo actualizar el inmueble.",
        description: data.error.message,
      });
      return;
    }
    toast({
      variant: "success",
      message: "Inmueble actualizado con éxito.",
    });
    router.history.back();
  };

  const onCancelar = () => {
    router.history.back();
  };

  if (id == null) {
    return (
      <ErrorState
        title="Inmueble no encontrado"
        description="La URL no incluye un identificador válido."
        action={
          <Link to="/dash/inmuebles/lista" className={buttonVariants({ variant: "secondary" })}>
            <ArrowLeftIcon size={16} />
            Volver a inmuebles
          </Link>
        }
      />
    );
  }

  if (loading) return <FormSkeleton />;

  if (error != null || !inmuebleData) {
    return (
      <ErrorState
        title="No pudimos cargar el inmueble"
        description={error ?? "No se encontró la información solicitada."}
        action={
          <>
            <button type="button" onClick={reload} className={buttonVariants({ variant: "secondary" })}>
              <RefreshIcon size={16} />
              Reintentar
            </button>
            <Link to="/dash/inmuebles/lista" className={buttonVariants({ variant: "ghost" })}>
              Volver a inmuebles
            </Link>
          </>
        }
      />
    );
  }

  return (<>
    <Link
      to="/dash/inmuebles/lista"
      className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
    >
      <ArrowLeftIcon size={16} />
      Volver a inmuebles
    </Link>
    <InmuebleForm
      formTitle="Editar inmueble"
      key={id}
      inmuebleData={inmuebleData}
      onGuardar={onActualizar}
      onCancelar={onCancelar}
      className="max-w-4xl mx-auto"
    />
  </>);
}
