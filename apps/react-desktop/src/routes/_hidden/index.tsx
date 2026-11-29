import { createFileRoute } from '@tanstack/react-router'
import banner from '@/assets/banner.jpg';
import { useEffect, useState } from 'react';
import { ApiEndpoints } from '@/lib/api';
import type { Inmueble } from '@shared/schemas';
import { InmuebleCard } from '@/components/inmueble-card';

export const Route = createFileRoute('/_hidden/')({
  component: RouteComponent,
})

function RouteComponent() {
  const [data, setData] = useState<Inmueble[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsLoading(true);

    const fetchData = async () => {
      // list() es público puro: nunca envía la sesión, así que el homepage
      // siempre muestra solo inmuebles publicados.
      const result = await ApiEndpoints.v1.inmuebles.list();
      if (!result.isSuccess) {
        setError("Error loading the data.");
        setIsLoading(false);
        return;
      }
      setIsLoading(false);
      setData(result.value);
    }

    fetchData();
  }, [])

  if (isLoading) return <div>Cargando...</div>;
  if (error != null) return <div className="">{error}</div>;

  return (
    <main>
      <section id="banner">
        <div
          style={{ backgroundImage: `url(${banner})` }}
          className={`w-auto h-[400px] bg-cover bg-center flex items-center`}
        >
          <h1 className="text-white font-semibold text-4xl text-shadow-lg text-center mx-auto">Home Asesores Inmobiliarios</h1>
        </div>
      </section>

      <section id="listadoInmuebles" className='mx-2 lg:mx-4'>
        <h1 className="text-center text-3xl font-semibold my-8">Inmuebles</h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {
            data.map((item) => (
              <InmuebleCard inmueble={item} key={item.id} />
            ))
          }
        </div>
      </section>
    </main>
  );
}
