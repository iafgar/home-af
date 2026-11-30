import { InmuebleForm } from '@/components/inmueble-form';
import { useToast } from '@/lib/toast-context';
import { ApiEndpoints } from '@/lib/api';
import { type InmuebleInput } from '@shared/schemas';
import { createFileRoute, Link, useNavigate, useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react';
import { FormSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button-styles';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/modal';
import { AlertTriangleIcon, ArrowLeftIcon, RefreshIcon, TrashIcon } from '@/components/icons';

export const Route = createFileRoute(
  '/dash/_authenticated/inmuebles/editar/{-$id}',
)({
  component: RouteComponent,
})

function RouteComponent() {
  const { toast } = useToast();
  const router = useRouter();
  const navigate = useNavigate();
  const { id } = Route.useParams();
  const [inmuebleData, setInmuebleData] = useState<InmuebleInput>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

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

  const handleEliminar = async () => {
    if (id == null) return;

    setIsDeleting(true);
    const result = await ApiEndpoints.v1.inmuebles.remove(id);
    setIsDeleting(false);

    if (!result.isSuccess) {
      toast({
        variant: "error",
        message: "No se pudo eliminar el inmueble.",
        description: result.error.message,
      });
      return;
    }

    setShowDeleteModal(false);
    toast({
      variant: "success",
      message: "Inmueble eliminado.",
      description: inmuebleData?.publicacion.titulo,
    });
    navigate({ to: "/dash/inmuebles/lista" });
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
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <Link
        to="/dash/inmuebles/lista"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeftIcon size={16} />
        Volver a inmuebles
      </Link>
      <Button
        type="button"
        variant="danger"
        onClick={() => setShowDeleteModal(true)}
        leftIcon={<TrashIcon size={16} />}
      >
        Eliminar inmueble
      </Button>
    </div>
    <InmuebleForm
      formTitle="Editar inmueble"
      key={id}
      inmuebleData={inmuebleData}
      onGuardar={onActualizar}
      onCancelar={onCancelar}
      className="max-w-4xl mx-auto"
    />

    <Modal
      showModal={showDeleteModal}
      onClose={() => {
        if (!isDeleting) setShowDeleteModal(false);
      }}
      size="sm"
    >
      <div className="p-6">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AlertTriangleIcon size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-foreground">Eliminar inmueble</h2>
            <p className="mt-1 text-sm text-muted">
              ¿Seguro que quieres eliminar <span className="font-medium text-foreground">“{inmuebleData.publicacion.titulo}”</span>? Esta acción no se puede deshacer.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setShowDeleteModal(false)}
            disabled={isDeleting}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={handleEliminar}
            loading={isDeleting}
            loadingText="Eliminando…"
          >
            Eliminar inmueble
          </Button>
        </div>
      </div>
    </Modal>
  </>);
}
