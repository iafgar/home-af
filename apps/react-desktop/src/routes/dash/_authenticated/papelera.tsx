import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ApiEndpoints } from '@/lib/api'
import { formatDate, formatMoney } from '@/lib/utils'
import { useToast } from '@/lib/toast-context'
import type { TrashInmueble, TrashUpload } from '@shared/schemas'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge, type BadgeTone } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/empty-state'
import { ListSkeleton, TableSkeleton } from '@/components/ui/skeleton'
import { BuildingIcon, ImageIcon, RefreshIcon, TrashIcon } from '@/components/icons'

export const Route = createFileRoute('/dash/_authenticated/papelera')({
  component: RouteComponent,
})

const TIPO_TONES: Record<string, BadgeTone> = {
  casa: "warning",
  terreno: "success",
  otro: "neutral",
}

function expiryTone(days: number): BadgeTone {
  if (days <= 1) return "danger";
  if (days <= 3) return "warning";
  return "neutral";
}

function expiryLabel(days: number): string {
  if (days <= 0) return "Se purga hoy";
  if (days === 1) return "Se purga en 1 día";
  return `Se purga en ${days} días`;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function RouteComponent() {
  const { profile } = Route.useRouteContext();
  const { toast } = useToast();
  const isAdmin = profile.role === "admin";

  const [inmuebles, setInmuebles] = useState<TrashInmueble[]>([]);
  const [uploads, setUploads] = useState<TrashUpload[]>([]);
  const [graceSeconds, setGraceSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [restoringKey, setRestoringKey] = useState<string | null>(null);
  // Se fija al cargar (y al recargar) para no llamar Date.now() durante render.
  const [nowSeconds, setNowSeconds] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    let cancelled = false;

    const fetchTrash = async () => {
      const result = await ApiEndpoints.v1.trash.list();
      if (cancelled) return;
      setLoading(false);
      if (!result.isSuccess) {
        setError(result.error.message);
        return;
      }
      setNowSeconds(Math.floor(Date.now() / 1000));
      setGraceSeconds(result.value.grace_seconds);
      setInmuebles(result.value.inmuebles);
      setUploads(result.value.uploads);
    };

    void fetchTrash();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const reload = () => {
    setLoading(true);
    setError(null);
    setReloadToken((value) => value + 1);
  };

  const daysLeft = (markedAt: number) =>
    Math.max(0, Math.ceil((markedAt + graceSeconds - nowSeconds) / 86400));

  const handleRestoreInmueble = async (item: TrashInmueble) => {
    setRestoringKey(`inmueble-${String(item.id)}`);
    const result = await ApiEndpoints.v1.trash.restoreInmueble(item.id);
    setRestoringKey(null);
    if (!result.isSuccess) {
      toast({
        variant: "error",
        message: "No se pudo restaurar el inmueble.",
        description: result.error.message,
      });
      return;
    }
    // El restore también desmarca las imágenes del inmueble, así que se
    // recarga la papelera completa para reflejarlo.
    reload();
    toast({
      variant: "success",
      message: "Inmueble restaurado como privado.",
      description: item.titulo,
    });
  };

  const handleRestoreUpload = async (item: TrashUpload) => {
    setRestoringKey(`upload-${String(item.id)}`);
    const result = await ApiEndpoints.v1.trash.restoreUpload(item.id);
    setRestoringKey(null);
    if (!result.isSuccess) {
      toast({
        variant: "error",
        message: "No se pudo restaurar el archivo.",
        description: result.error.message,
      });
      return;
    }
    setUploads((prev) => prev.filter((u) => u.id !== item.id));
    toast({
      variant: "success",
      message: "Archivo restaurado.",
      description: `#${String(item.id)}`,
    });
  };

  const total = inmuebles.length + uploads.length;

  return (
    <div>
      <PageHeader
        eyebrow="Gestión"
        title="Papelera"
        description="Los inmuebles y archivos eliminados se conservan durante el periodo de gracia antes de borrarse definitivamente."
        actions={
          !loading && error == null ? (
            <Badge tone="neutral">
              {total} {total === 1 ? "elemento" : "elementos"}
            </Badge>
          ) : undefined
        }
      />

      {error != null ? (
        <ErrorState
          title="No pudimos cargar la papelera"
          description={error}
          action={
            <Button variant="secondary" onClick={reload} leftIcon={<RefreshIcon size={16} />}>
              Reintentar
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BuildingIcon size={18} className="text-primary" />
                Inmuebles
              </CardTitle>
              <CardDescription>
                {isAdmin
                  ? "Inmuebles eliminados de todos los usuarios que aún se pueden restaurar."
                  : "Tus inmuebles eliminados que aún se pueden restaurar."}
              </CardDescription>
            </CardHeader>

            {loading ? (
              <div className="p-4">
                <TableSkeleton rows={3} columns={5} className="border-0 shadow-none" />
              </div>
            ) : inmuebles.length === 0 ? (
              <EmptyState
                icon={<TrashIcon size={22} />}
                title="No hay inmuebles en la papelera"
                description="Cuando elimines un inmueble aparecerá aquí durante el periodo de gracia."
                className="border-0 bg-transparent"
              />
            ) : (
              <div className="scrollbar-thin overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-surface-muted text-xs uppercase tracking-wide text-muted">
                      <th className="px-5 py-3 font-semibold first:pl-5">Inmueble</th>
                      <th className="px-5 py-3 font-semibold">Tipo</th>
                      <th className="px-5 py-3 font-semibold">Ubicación</th>
                      {isAdmin && <th className="px-5 py-3 font-semibold">Dueño</th>}
                      <th className="px-5 py-3 font-semibold">Eliminado</th>
                      <th className="px-5 py-3 font-semibold">Purga</th>
                      <th className="px-5 py-3 pr-5 text-right font-semibold">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inmuebles.map((item) => {
                      const days = daysLeft(item.updated_at);
                      return (
                        <tr
                          key={String(item.id)}
                          className="border-b border-border/70 transition-colors last:border-0 hover:bg-surface-muted/60"
                        >
                          <td className="px-5 py-3.5 first:pl-5">
                            <p className="font-medium text-foreground">{item.titulo || `#${String(item.id)}`}</p>
                            <p className="mt-0.5 text-xs text-subtle">
                              #{String(item.id)} · {formatMoney(item.precio00 / 100)}
                            </p>
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge tone={TIPO_TONES[item.tipo] ?? "neutral"}>{item.tipo}</Badge>
                          </td>
                          <td className="px-5 py-3.5 text-muted">
                            {item.municipio}, {item.estado}
                          </td>
                          {isAdmin && (
                            <td className="px-5 py-3.5 text-muted">
                              {item.username ?? `#${String(item.user_id)}`}
                            </td>
                          )}
                          <td className="px-5 py-3.5 text-muted">{formatDate(item.updated_at, "s")}</td>
                          <td className="px-5 py-3.5">
                            <Badge tone={expiryTone(days)}>{expiryLabel(days)}</Badge>
                          </td>
                          <td className="px-5 py-3.5 pr-5 text-right">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleRestoreInmueble(item)}
                              loading={restoringKey === `inmueble-${String(item.id)}`}
                              loadingText="Restaurando…"
                            >
                              Restaurar
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageIcon size={18} className="text-primary" />
                Archivos
              </CardTitle>
              <CardDescription>
                {isAdmin
                  ? "Archivos eliminados de todos los usuarios que aún se pueden restaurar."
                  : "Tus archivos eliminados que aún se pueden restaurar."}
              </CardDescription>
            </CardHeader>

            {loading ? (
              <div className="p-5 sm:p-6">
                <ListSkeleton rows={3} />
              </div>
            ) : uploads.length === 0 ? (
              <EmptyState
                icon={<ImageIcon size={22} />}
                title="No hay archivos en la papelera"
                description="Cuando elimines un inmueble, sus imágenes huérfanas aparecerán aquí."
                className="border-0 bg-transparent"
              />
            ) : (
              <CardContent>
                <ul className="space-y-2">
                  {uploads.map((item) => {
                    const days = daysLeft(item.deleted_at);
                    return (
                      <li
                        key={String(item.id)}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted/40 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 text-sm text-foreground">
                            Archivo #{String(item.id)}
                            <Badge tone="neutral">{item.mime_type}</Badge>
                            <Badge tone="neutral">{formatSize(item.size)}</Badge>
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            Eliminado el {formatDate(item.deleted_at, "s")}
                            {isAdmin && ` · ${item.username ?? `#${String(item.user_id)}`}`}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge tone={expiryTone(days)}>{expiryLabel(days)}</Badge>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleRestoreUpload(item)}
                            loading={restoringKey === `upload-${String(item.id)}`}
                            loadingText="Restaurando…"
                          >
                            Restaurar
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
