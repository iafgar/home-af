import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import banner from '@/assets/banner.jpg';
import { useEffect, useState } from 'react';
import { ApiEndpoints } from '@/lib/api';
import type { Inmueble, InmuebleInput } from '@packages/ts-shared/schemas';
import { capitalizeString, formatMetric, formatMoney, TIPO_ICONS } from '@/lib/utils';
import imgNotFound from '@/assets/imgNotFound.jpg';

export const Route = createFileRoute('/_hidden/')({
  component: RouteComponent,
})

function InmuebleCard({ inmueble }: { inmueble: Inmueble }) {
  //const navigate = useNavigate();

  return (
    <Link to={`/inmuebles/${inmueble.id}`}>
      <div
        className="bg-background-light rounded-sm overflow-hidden shadow-sm border border-stone-200 hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col"
      >
        {/* Header */}
        <div className="bg-background-dark px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* <span className="text-2xl">{TIPO_ICONS[inmueble.tipo] ?? "🏠"}</span> */}
            <span className="text-text-inverse text-lg font-semibold tracking-wide">
              {capitalizeString(inmueble.tipo)}
            </span>
          </div>
          <span
            className={`text-xs font-medium px-3 py-1 rounded-full ${inmueble.contrato === "renta"
              ? "bg-vintage-berry-100 text-vintage-berry-800 border border-vintage-berry-300"
              : "bg-mint-cream-100 text-mint-cream-800 border border-mint-cream-300"
              }`}
          >
            {inmueble.contrato}
          </span>
        </div>

        {/* Portada */}
        <div className="space-y-1 max-w-[100%] h-[300px] overflow-hidden">
          <img className='w-[100%] h-[100%] object-cover object-center'
            src={`/api/v1/uploads/${inmueble.publicacion.portada}`}
            alt=""
            srcSet=""
            onError={({ currentTarget }) => {
              currentTarget.onerror = null;
              currentTarget.src = imgNotFound;
            }}
          />
        </div>

        {/* Datos Genéricos */}
        <div className="px-5 py-4 flex flex-col gap-3 flex-1">
          <div className="flex items-end justify-between border-b border-stone-200 pb-3">
            <div>
              <p className="text-xs text-stone-400 uppercase tracking-widest">Precio</p>
              <p className="font-serif text-stone-800 text-xl font-semibold">
                {formatMoney(inmueble.precio00 / 100.0)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-stone-400 uppercase tracking-widest">Área</p>
              <p className="font-serif text-stone-800 text-xl font-semibold">
                {formatMetric(inmueble.area00)}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-stone-400 uppercase tracking-widest">Ubicación</p>
            <p className="text-stone-800 font-medium text-sm">
              {inmueble.tipo_asentamiento} {inmueble.asentamiento}
            </p>
            <p className="text-stone-500 text-xs">
              {inmueble.municipio}, {inmueble.estado} · CP {inmueble.codigo_postal}
            </p>
            <p className="text-stone-500 text-xs">
              Núm. exterior: {inmueble.num_exterior}
              {inmueble.num_interior ? ` · Interior: ${inmueble.num_interior}` : ""}
            </p>
          </div>
        </div>
      </div>
    </Link>
  );
}

function RouteComponent() {
  const [data, setData] = useState<Inmueble[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsLoading(true);

    const fetchData = async () => {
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
