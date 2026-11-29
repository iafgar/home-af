import { ApiEndpoints } from '@/lib/api';
import { type Upload } from '@packages/ts-shared/schemas';
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Modal } from '@/components/modal';

export const Route = createFileRoute('/dash/_authenticated/uploads')({
  component: RouteComponent,
})

function RouteComponent() {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedUpload, setSelectedUpload] = useState<Upload | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const data = await ApiEndpoints.v1.uploads.list();
      setLoading(false);
      if (!data.isSuccess) {
        setError(data.error.message);
      } else {
        setUploads(data.value);
      }
    }
    fetchData();
  }, []);

  if (loading) return <>loading...</>;

  return (
    <>
      <div className="grid grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-8">
        {uploads.map((item) => (
          <div
            key={item.id}
            className="bg-stone-300 m-1 cursor-pointer hover:opacity-80 transition-opacity"
            onClick={() => setSelectedUpload(item)}
          >
            <img
              src={`/api/v1/uploads/${item.id}`}
              alt=""
              className="w-32 h-32 object-cover border border-3 border-stone-600/30 rounded-sm"
            />
          </div>
        ))}
      </div>

      {selectedUpload && (
        <Modal
          className=''
          showModal={true}
          onClose={() => setSelectedUpload(null)}
        >
          <img
            src={`/api/v1/uploads/${selectedUpload.id}`}
            alt=""
            className="w-full max-h-[70vh] object-contain bg-stone-100"
          />

          {/* Detalles */}
          <div className="p-4 border-t border-stone-200">
            <p className="text-sm text-stone-500 font-mono">ID: {selectedUpload.id}</p>
            {selectedUpload.mime_type && (
              <p className="text-sm text-stone-500 mt-1">Tipo: {selectedUpload.mime_type}</p>
            )}
            {selectedUpload.size && (
              <p className="text-sm text-stone-500 mt-1">
                Tamaño: {(selectedUpload.size / 1024).toFixed(1)} KB
              </p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}