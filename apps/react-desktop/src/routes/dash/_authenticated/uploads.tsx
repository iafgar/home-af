import { ApiEndpoints } from '@/lib/api';
import { type Upload } from '@shared/schemas';
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Modal } from '@/components/modal';
import { PageHeader } from '@/components/ui/page-header';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button-styles';
import { GallerySkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/empty-state';
import { ImageIcon, RefreshIcon } from '@/components/icons';

export const Route = createFileRoute('/dash/_authenticated/uploads')({
  component: RouteComponent,
})

function RouteComponent() {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedUpload, setSelectedUpload] = useState<Upload | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const fetchUploads = async () => {
      const data = await ApiEndpoints.v1.uploads.list();
      if (cancelled) return;
      setLoading(false);
      if (data.isSuccess) {
        setUploads(data.value);
      } else {
        setError(data.error.message);
      }
    };

    void fetchUploads();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const reload = () => {
    setLoading(true);
    setError(null);
    setReloadToken((value) => value + 1);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Biblioteca"
        title="Archivos"
        description="Imágenes disponibles para portadas y galerías de tus inmuebles."
        actions={
          <>
            {!loading && error == null && (
              <Badge tone="neutral">
                {uploads.length} {uploads.length === 1 ? "archivo" : "archivos"}
              </Badge>
            )}
            <button type="button" onClick={reload} className={buttonVariants({ variant: "secondary" })}>
              <RefreshIcon size={16} />
              Actualizar
            </button>
          </>
        }
      />

      {loading ? (
        <GallerySkeleton count={12} />
      ) : error != null ? (
        <ErrorState
          title="No pudimos cargar los archivos"
          description={error}
          action={
            <button type="button" onClick={reload} className={buttonVariants({ variant: "secondary" })}>
              <RefreshIcon size={16} />
              Reintentar
            </button>
          }
        />
      ) : uploads.length === 0 ? (
        <EmptyState
          icon={<ImageIcon size={22} />}
          title="La biblioteca está vacía"
          description="Sube imágenes desde el formulario de un inmueble para verlas aquí."
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {uploads.map((item) => (
            <button
              key={String(item.id)}
              type="button"
              onClick={() => setSelectedUpload(item)}
              className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-surface-muted shadow-sm transition-all hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <img
                src={`/api/v1/uploads/${item.id}`}
                alt={`Archivo ${item.id}`}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 text-left text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                #{String(item.id)}
              </span>
            </button>
          ))}
        </div>
      )}

      {selectedUpload && (
        <Modal
          showModal
          onClose={() => setSelectedUpload(null)}
          size="xl"
        >
          <img
            src={`/api/v1/uploads/${selectedUpload.id}`}
            alt={`Archivo ${selectedUpload.id}`}
            className="max-h-[70vh] w-full bg-surface-muted object-contain"
          />

          <div className="flex flex-wrap items-center gap-3 border-t border-border p-4">
            <Badge tone="primary">ID: {String(selectedUpload.id)}</Badge>
            {selectedUpload.mime_type && (
              <Badge tone="neutral">{selectedUpload.mime_type}</Badge>
            )}
            {selectedUpload.size && (
              <Badge tone="neutral">{(selectedUpload.size / 1024).toFixed(1)} KB</Badge>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
