import InmueblesTable from '@/components/inmueble-table';
import { ApiEndpoints } from '@/lib/api'
import { capitalizeString } from '@/lib/utils';
import { type Inmueble } from '@shared/schemas';
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react';

export const Route = createFileRoute('/dash/_authenticated/inmuebles/lista')({
  component: RouteComponent,
})

const TIPOS = ["Todos", "casa", "terreno", "otro"];

function RouteComponent() {
  const [data, setData] = useState<Inmueble[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterTipo, setFilterTipo] = useState<string>("Todos");

  useEffect(() => {
    setIsLoading(true);

    const fetchData = async () => {
      // listAll(): todos los no borrados (drafts y privados incluidos).
      const result = await ApiEndpoints.v1.inmuebles.listAll();
      if (!result.isSuccess) {
        setError("Error loading the data.");
        setIsLoading(false);
        return;
      }
      setIsLoading(false);
      setData(result.value);
    }
    fetchData();
  }, []);

  const filteredData = useMemo(() => {
    if (filterTipo === "Todos") return data;
    return data.filter(i => i.tipo === filterTipo);
  }, [data, filterTipo]);

  if (isLoading) return <div>Cargando....</div>;
  if (error != null) return <div>{error}</div>;

  return (<>
    <div className="mb-4 flex items-end gap-4">
      <div className="flex flex-col gap-1">
        <label className="text-xs text-stone-400">Filtrar por tipo</label>
        <select
          value={filterTipo}
          onChange={e => setFilterTipo(e.target.value)}
          className="h-9 px-3 text-sm border border-stone-200 rounded-lg bg-white text-stone-800 outline-none focus:border-stone-400 focus:ring-2 focus:ring-stone-100 transition-all"
        >
          {TIPOS.map(t => (
            <option key={t} value={t}>{capitalizeString(t)}</option>
          ))}
        </select>
      </div>
    </div>
    <InmueblesTable inmuebles={filteredData}/>
  </>);
}
