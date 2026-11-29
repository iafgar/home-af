import { ApiEndpoints } from '@/lib/api';
import { type Inmueble } from '@packages/ts-shared/schemas';
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react';
import { Carousel } from '@/components/carousel';
import { formatMetric, formatMoney } from '@/lib/utils';
import { SimpleTable } from '@/components/simple-table';

export const Route = createFileRoute('/_hidden/inmuebles/$id')({
  component: RouteComponent,
})

function RouteComponent() {
  const { id } = Route.useParams();
  const [inmueble, setInmueble] = useState<Inmueble | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      const result = await ApiEndpoints.v1.inmuebles.get(id);
      if (!result.isSuccess) {
        setError(result.error.message);
        return;
      }
      setInmueble(result.value);
    }

    fetchData();
  }, []);

  if (inmueble == null) return <>Cargando...</>;

  const carouselSlides = inmueble.publicacion.carrusel.map((slide) => ({
    src: `/api/v1/uploads/${slide.imagen_id}`,
    caption: slide.caption,
  }));

  const inmuebleDetalles = [
    { label: "Area", value: formatMetric(inmueble.area00) },
    { label: "Precio", value: `${formatMoney(inmueble.precio00 / 100)}` },
    { label: "Estado", value: inmueble.estado },
    { label: "Municipio", value: inmueble.municipio },
    { label: "Codigo Postal", value: inmueble.codigo_postal },
    { label: "Tipo de Asentamiento", value: inmueble.tipo_asentamiento },
    { label: "Asentamiento", value: inmueble.asentamiento },
    { label: "Número exterior", value: inmueble.num_exterior },
    { label: "Número interior", value: inmueble.num_interior },
  ];

  const masDetalles = [];

  if (inmueble.tipo === "casa") {
    if (inmueble.metros_construidos00 != null) masDetalles.push({ label: "Metros construidos", value: formatMetric(inmueble.metros_construidos00) });
    masDetalles.push({ label: "Núm. Áreas", value: inmueble.num_areas });
    masDetalles.push({ label: "Núm. Recámaras", value: inmueble.num_recamaras });
    masDetalles.push({ label: "Núm. Baños", value: inmueble.num_banos });
    if (inmueble.num_piscinas != null) {
      if (inmueble.num_piscinas === 1) masDetalles.push({ label: "Piscina", value: "Si" });
      else if (inmueble.num_piscinas > 1) masDetalles.push({ label: "Núm. Piscinas", value: inmueble.num_piscinas });
    }
  } else if (inmueble.tipo === "terreno") {
  }

  return (
    <main>
      <section id="info" className=''>
        <div className="flex w-full mx-auto gap-2 p-2 lg:gap-4 lg:p-4">
          {/* Mitad izquierda: imagen de fondo con texto superpuesto */}
          <div id="infoGeneral" className="relative w-1/2">
            <img
              src={`/api/v1/uploads/${inmueble.publicacion.portada}`}
              alt={inmueble.publicacion.titulo}
              className="w-full h-full max-h-[80vh] lg:max-h-[60vh] object-cover block"
            />
            <div className="absolute inset-0 flex items-center p-4 bg-black/30">
              <div className="w-full">
                <h1 className="text-white font-semibold text-3xl lg:text-4xl p-10 text-shadow-lg text-center">
                  {inmueble.publicacion.titulo}
                </h1>
                <div className="bg-gray-300/45 p-4">
                  <p className="text-white text-xl lg:text-2xl text-shadow-md text-justify">
                    {inmueble.publicacion.descripcion}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Mitad derecha: información adicional */}
          <div className="w-1/2 p-8 bg-white overflow-y-auto">
            <h2 className="text-2xl font-bold text-gray-800 mb-6">Detalles del inmueble</h2>
            <SimpleTable rows={inmuebleDetalles} />
          </div>
        </div>
      </section>

      <section id="" className='py-4'>
        <Carousel slides={carouselSlides} />
      </section>

      <section id="" className="py-4 grid grid-cols-2">
        <div className="p-4 lg:p-12">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">{inmueble.tipo === "casa" ? "Detalles de la casa" : inmueble.tipo === "terreno" ? "Detalles del terreno" : "Mäs detalles"}</h2>
          <SimpleTable rows={masDetalles} />
        </div>

        <div className="p-4 lg:p-12">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">Contacto</h2>
          <h3 className="text-lg font-semibold text-gray-600 mb-6 text-center">Nombre: <span className='italic'>{inmueble.publicacion.contacto.nombre}</span></h3>
          {inmueble.publicacion.contacto.email != null
            ? <h3 className="text-lg font-semibold text-gray-600 mb-6 text-center">Email: <span className='italic'>{inmueble.publicacion.contacto.email}</span></h3>
            : <></>
          }
          {inmueble.publicacion.contacto.telefono != null
            ? <h3 className="text-lg font-semibold text-gray-600 mb-6 text-center">Teléfono: <span className='italic'>{inmueble.publicacion.contacto.telefono}</span></h3>
            : <></>
          }
        </div>
      </section>
    </main>
  );
}


{/* <div className="space-y-1 w-[200px] p-4 bg-white">
            <p className="text-xs text-stone-400 uppercase tracking-widest">Ubicación</p>
            <p className="text-stone-800 font-medium text-lg">
              {inmueble.tipo_asentamiento} {inmueble.asentamiento}
            </p>
            <p className="text-stone-500 text-lg">
              {inmueble.municipio}, {inmueble.estado} · CP {inmueble.codigo_postal}
            </p>
            <p className="text-stone-500 text-lg">
              Núm. exterior: {inmueble.num_exterior}
              {inmueble.num_interior ? ` · Interior: ${inmueble.num_interior}` : ""}
            </p>
          </div> */}

{/* <div className="bg-white p-4 w-[200px]">
            <div className="">
              <p className="pb-2 text-xs text-stone-400 uppercase tracking-widest">Precio</p>
              <p className="pb-2 text-xl font-semibold">
                {formatPrecio(inmueble.precio00 / 100.0)}
              </p>
            </div>
            <div className="">
              <p className="pb-2 text-xs text-stone-400 uppercase tracking-widest">Área</p>
              <p className="pb-2 text-xl font-semibold">
                {inmueble.area00 / 100.0} m²
              </p>
            </div>
          </div> */}
