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
import { Modal } from '@/components/modal';
import { Button } from '@/components/ui/button';
import { useToast } from '@/lib/toast-context';
import { AlertTriangleIcon, PlusSignIcon, RefreshIcon } from '@/components/icons';

export const Route = createFileRoute('/dash/_authenticated/inmuebles/lista')({
  component: RouteComponent,
})

const TIPOS = ["Todos", "casa", "terreno", "otro"];

function RouteComponent() {
  const { profile } = Route.useRouteContext();
  const { toast } = useToast();
  const [data, setData] = useState<Inmueble[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterTipo, setFilterTipo] = useState<string>("Todos");
  const [reloadToken, setReloadToken] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<Inmueble | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [savingVisibilityId, setSavingVisibilityId] = useState<number | bigint | null>(null);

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

  const canManage = (inmueble: Inmueble) =>
    profile.role === "admin" || String(inmueble.user_id) === String(profile.id);

  const handleVisibilityChange = async (
    inmueble: Inmueble,
    visibility: "public" | "private",
  ) => {
    if (inmueble.visibility === visibility) return;

    setSavingVisibilityId(inmueble.id);
    const result = await ApiEndpoints.v1.inmuebles.setVisibility(String(inmueble.id), visibility);
    setSavingVisibilityId(null);

    if (!result.isSuccess) {
      toast({
        variant: "error",
        message: "No se pudo cambiar la visibilidad.",
        description: result.error.message,
      });
      return;
    }

    setData(prev => prev.map(i => (i.id === inmueble.id ? { ...i, visibility } : i)));
    toast({
      variant: "success",
      message: visibility === "public" ? "Inmueble publicado." : "Inmueble marcado como privado.",
    });
  };

  const handleEliminar = async () => {
    if (deleteTarget == null) return;

    setIsDeleting(true);
    const result = await ApiEndpoints.v1.inmuebles.remove(String(deleteTarget.id));
    setIsDeleting(false);

    if (!result.isSuccess) {
      toast({
        variant: "error",
        message: "No se pudo eliminar el inmueble.",
        description: result.error.message,
      });
      return;
    }

    setData(prev => prev.filter(i => i.id !== deleteTarget.id));
    setDeleteTarget(null);
    toast({
      variant: "success",
      message: "Inmueble eliminado.",
      description: deleteTarget.publicacion.titulo,
    });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Gestión"
        title="Inmuebles"
        description="Consulta, filtra, edita y elimina las propiedades de tu portafolio."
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
          <InmueblesTable
            inmuebles={filteredData}
            onDelete={setDeleteTarget}
            onVisibilityChange={handleVisibilityChange}
            canManage={canManage}
            savingVisibilityId={savingVisibilityId}
          />
          <p className="mt-2 text-xs text-subtle sm:hidden">
            Desliza horizontalmente para ver todas las columnas.
          </p>
        </>
      )}

      <Modal
        showModal={deleteTarget != null}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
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
                {deleteTarget?.publicacion.titulo != null
                  ? <>¿Seguro que quieres eliminar <span className="font-medium text-foreground">“{deleteTarget.publicacion.titulo}”</span>? Se moverá a la papelera y podrás restaurarlo durante el periodo de gracia.</>
                  : "¿Seguro que quieres eliminar este inmueble? Se moverá a la papelera y podrás restaurarlo durante el periodo de gracia."}
              </p>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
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
    </div>
  );
}
