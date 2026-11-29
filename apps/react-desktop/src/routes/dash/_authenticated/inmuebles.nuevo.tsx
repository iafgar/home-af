import { InmuebleForm } from '@/components/inmueble-form';
import { ApiEndpoints } from '@/lib/api';
import { type InmuebleInput } from '@packages/ts-shared/schemas';
import { createFileRoute, useRouter } from '@tanstack/react-router'

export const Route = createFileRoute('/dash/_authenticated/inmuebles/nuevo')({
  component: RouteComponent,
})


function RouteComponent() {
  const router = useRouter();

  const onGuardar = async (inmueble: InmuebleInput) => {
    const data = await ApiEndpoints.v1.inmuebles.save(inmueble);
    console.log(data);
    router.history.back();
  };

  const onCancelar = () => {
    router.history.back();
  };

  return (<>
    <InmuebleForm
    formTitle="Nuevo Inmueble"
      className='max-w-4xl mx-auto'
      onGuardar={onGuardar}
      onCancelar={onCancelar}
    />
  </>);
}
