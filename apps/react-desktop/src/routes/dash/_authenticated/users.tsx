import { createFileRoute, redirect } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ApiEndpoints } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { useToast } from '@/components/toast'
import type { UserProfile, UserRole } from '@shared/schemas'

export const Route = createFileRoute('/dash/_authenticated/users')({
  // Segunda barrera (la primera es no mostrar el link en el sidebar): si un
  // usuario sin rol admin escribe la URL, vuelve a la lista de inmuebles.
  beforeLoad: ({ context }) => {
    if (context.profile?.role !== 'admin') {
      throw redirect({ to: '/dash/inmuebles/lista' })
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  const { profile } = Route.useRouteContext();
  const { toast } = useToast();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | bigint | null>(null);

  useEffect(() => {
    const fetchUsers = async () => {
      const result = await ApiEndpoints.v1.admin.users();
      setLoading(false);
      if (result.isSuccess) {
        setUsers(result.value);
      } else {
        toast({ variant: "error", message: "No se pudieron cargar los usuarios.", description: result.error.message });
      }
    };
    void fetchUsers();
  }, [toast]);

  const handleRoleChange = async (user: UserProfile, role: UserRole) => {
    setSavingId(user.id);
    const result = await ApiEndpoints.v1.admin.setRole(user.id, role);
    setSavingId(null);
    if (!result.isSuccess) {
      toast({ variant: "error", message: "No se pudo cambiar el rol.", description: result.error.message });
      return;
    }
    setUsers((list) => list.map((u) => (u.id === user.id ? { ...u, role } : u)));
    toast({ variant: "success", message: `Rol de ${user.username} actualizado.` });
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-medium text-gray-900">Usuarios</h2>
        <p className="mt-1 text-sm text-gray-500">
          Cambiar el rol cierra las sesiones del usuario para que el cambio surta efecto de inmediato.
        </p>

        <div className="mt-4 overflow-x-auto">
          {loading ? (
            <p className="text-sm text-gray-500">Cargando usuarios…</p>
          ) : users.length === 0 ? (
            <p className="text-sm text-gray-500">No hay usuarios.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-400">
                  <th className="py-3 pr-4 font-medium">Usuario</th>
                  <th className="py-3 pr-4 font-medium">Correo</th>
                  <th className="py-3 pr-4 font-medium">Rol</th>
                  <th className="py-3 font-medium">Registrado</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isSelf = String(user.id) === String(profile.id);
                  return (
                    <tr key={String(user.id)} className="border-b border-gray-100 last:border-0">
                      <td className="py-3 pr-4 text-gray-800">
                        {user.username}
                        {isSelf && (
                          <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                            Tú
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-gray-600">{user.email}</td>
                      <td className="py-3 pr-4">
                        <select
                          value={user.role}
                          onChange={(e) => handleRoleChange(user, e.target.value as UserRole)}
                          disabled={isSelf || savingId === user.id}
                          className="rounded-lg border border-gray-200 px-2 py-1 text-sm outline-none transition focus:border-gray-400 disabled:opacity-50"
                        >
                          <option value="user">Usuario</option>
                          <option value="admin">Administrador</option>
                        </select>
                      </td>
                      <td className="py-3 text-gray-600">{formatDate(user.created_at, "s")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
