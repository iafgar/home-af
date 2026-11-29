import { InmuebleForm } from '@/components/inmueble-form';
import { ApiEndpoints } from '@/lib/api';
import { type InmuebleInput } from '@shared/schemas';
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { useToast } from '@/lib/toast-context';
import { ArrowLeftIcon } from '@/components/icons';

export const Route = createFileRoute('/dash/_authenticated/inmuebles/nuevo')({
  component: RouteComponent,
})


function RouteComponent() {
  const router = useRouter();
  const { toast } = useToast();

  const onGuardar = async (inmueble: InmuebleInput) => {
    const data = await ApiEndpoints.v1.inmuebles.save(inmueble);
    if (!data.isSuccess) {
      toast({
        variant: "error",
        message: "No se pudo guardar el inmueble.",
        description: data.error.message,
      });
      return;
    }
    toast({ variant: "success", message: "Inmueble creado con éxito." });
    router.history.back();
  };

  const onCancelar = () => {
    router.history.back();
  };

  return (
    <>
      <Link
        to="/dash/inmuebles/lista"
        className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeftIcon size={16} />
        Volver a inmuebles
      </Link>
      <InmuebleForm
        formTitle="Nuevo inmueble"
        className='max-w-4xl mx-auto'
        onGuardar={onGuardar}
        onCancelar={onCancelar}
      />
    </>
  );
}
