import { InmuebleForm } from '@/components/inmueble-form';
import LoadingSpinner from '@/components/loading-spinner';
import { useToast } from '@/components/toast';
import { ApiEndpoints } from '@/lib/api';
import { type InmuebleInput } from '@packages/ts-shared/schemas';
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react';

export const Route = createFileRoute(
  '/dash/_authenticated/inmuebles/editar/{-$id}',
)({
  component: RouteComponent,
})

function RouteComponent() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const router = useRouter();
  const { id } = Route.useParams();
  const [inmuebleData, setInmuebleData] = useState<InmuebleInput>();
  const [loading, setLoading] = useState(false);
  const fetchInmuebleData = async () => {
    setLoading(true);
    const data = await ApiEndpoints.v1.inmuebles.get(id);
    setLoading(false);
    if (!data.isSuccess) {
      console.error(data.error);
      toast({ variant: "error", message: "Ocurrió un error", description: data.error.message });
      return;
    }
    setInmuebleData(data.value);
  };

  useEffect(() => {
    if (id != null) fetchInmuebleData();
  }, [id]);

  const onActualizar = async (inmueble: InmuebleInput) => {
    const data = await ApiEndpoints.v1.inmuebles.update(id, inmueble);
    if (!data.isSuccess) {
      toast({
        variant: "error",
        message: "[SOME ERROR HAPPENED]",
      });
      console.log(data);
      return;
    }
    toast({
      variant: "success",
      message: "Inmueble actualizado con éxito.",
    });
    router.history.back();
    // navigate({ to: `/dash/inmuebles/lista` });
  };

  const onCancelar = () => {
    router.history.back();
    // navigate({ to: `/dash/inmuebles/editar/` });
  };

  if (id == null) return <></>;
  if (loading) return <LoadingSpinner className='mx-auto' />;
  if (!inmuebleData) return <></>;

  return (<>
    <InmuebleForm
      formTitle="Editar Inmueble"
      key={id}
      inmuebleData={inmuebleData}
      onGuardar={onActualizar}
      onCancelar={onCancelar}
      className="max-w-4xl mx-auto"
    />
  </>);
}
