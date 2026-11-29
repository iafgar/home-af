import InmueblesTable from '@/components/inmueble-table';
import { ApiEndpoints } from '@/lib/api'
import { capitalizeString } from '@/lib/utils';
import { type Inmueble } from '@shared/schemas';
import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button-styles';
import { Field, Select } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/empty-state';
import { PlusSignIcon, RefreshIcon } from '@/components/icons';

export const Route = createFileRoute('/dash/_authenticated/inmuebles/lista')({
  component: RouteComponent,
})

const TIPOS = ["Todos", "casa", "terreno", "otro"];

function RouteComponent() {
  const [data, setData] = useState<Inmueble[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterTipo, setFilterTipo] = useState<string>("Todos");
  const [reloadToken, setReloadToken] = useState(0);

  // listAll(): todos los no borrados (drafts y privados incluidos).
  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      const result = await ApiEndpoints.v1.inmuebles.listAll();
      if (cancelled) return;
      setIsLoading(false);
      if (!result.isSuccess) {
        setError("No se pudieron cargar los inmuebles.");
        return;
      }
      setData(result.value);
    };

    void fetchData();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const reload = () => {
    setIsLoading(true);
    setError(null);
    setReloadToken((value) => value + 1);
  };

  const filteredData = useMemo(() => {
    if (filterTipo === "Todos") return data;
    return data.filter(i => i.tipo === filterTipo);
  }, [data, filterTipo]);

  return (
    <div>
      <PageHeader
        eyebrow="Gestión"
        title="Inmuebles"
        description="Consulta, filtra y edita las propiedades de tu portafolio."
        actions={
          <>
            {!isLoading && error == null && (
              <Badge tone="neutral">
                {filteredData.length} de {data.length}
              </Badge>
            )}
            <Link to="/dash/inmuebles/nuevo" className={buttonVariants({ size: "md" })}>
              <PlusSignIcon size={16} />
              Nuevo inmueble
            </Link>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-4 rounded-xl border border-border bg-surface p-4 shadow-sm">
        <Field label="Filtrar por tipo" className="max-w-48">
          <Select
            value={filterTipo}
            onChange={e => setFilterTipo(e.target.value)}
          >
            {TIPOS.map(t => (
              <option key={t} value={t}>{capitalizeString(t)}</option>
            ))}
          </Select>
        </Field>
      </div>

      {isLoading ? (
        <TableSkeleton rows={8} columns={7} />
      ) : error != null ? (
        <ErrorState
          title="No pudimos cargar los inmuebles"
          description={error}
          action={
            <button type="button" onClick={reload} className={buttonVariants({ variant: "secondary" })}>
              <RefreshIcon size={16} />
              Reintentar
            </button>
          }
        />
      ) : (
        <>
          <InmueblesTable inmuebles={filteredData} />
          <p className="mt-2 text-xs text-subtle sm:hidden">
            Desliza horizontalmente para ver todas las columnas.
          </p>
        </>
      )}
    </div>
  );
}
