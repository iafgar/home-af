import { createFileRoute, redirect } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ApiEndpoints } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { useToast } from '@/lib/toast-context'
import type { UserProfile, UserRole } from '@shared/schemas'
import { PageHeader } from '@/components/ui/page-header'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/input'
import { TableSkeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { UsersIcon } from '@/components/icons'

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
    <div>
      <PageHeader
        eyebrow="Administración"
        title="Usuarios"
        description="Cambiar el rol cierra las sesiones del usuario para que el cambio surta efecto de inmediato."
        actions={
          !loading ? (
            <Badge tone="neutral">
              {users.length} {users.length === 1 ? "usuario" : "usuarios"}
            </Badge>
          ) : undefined
        }
      />

      <Card>
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={5} columns={4} className="border-0 shadow-none" />
          </div>
        ) : users.length === 0 ? (
          <EmptyState
            icon={<UsersIcon size={22} />}
            title="No hay usuarios"
            description="Cuando se registren usuarios aparecerán en esta lista."
            className="border-0 bg-transparent"
          />
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-muted text-xs uppercase tracking-wide text-muted">
                  <th className="px-5 py-3 font-semibold first:pl-5">Usuario</th>
                  <th className="px-5 py-3 font-semibold">Correo</th>
                  <th className="px-5 py-3 font-semibold">Rol</th>
                  <th className="px-5 py-3 pr-5 font-semibold">Registrado</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isSelf = String(user.id) === String(profile.id);
                  return (
                    <tr
                      key={String(user.id)}
                      className="border-b border-border/70 transition-colors last:border-0 hover:bg-surface-muted/60"
                    >
                      <td className="px-5 py-3.5 text-foreground first:pl-5">
                        <span className="inline-flex items-center gap-2">
                          {user.username}
                          {isSelf && <Badge tone="primary">Tú</Badge>}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-muted">{user.email}</td>
                      <td className="px-5 py-3.5">
                        <div className="w-40">
                          <Select
                            value={user.role}
                            onChange={(e) => handleRoleChange(user, e.target.value as UserRole)}
                            disabled={isSelf || savingId === user.id}
                            className="h-9 text-sm"
                            aria-label={`Rol de ${user.username}`}
                          >
                            <option value="user">Usuario</option>
                            <option value="admin">Administrador</option>
                          </Select>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 pr-5 text-muted">{formatDate(user.created_at, "s")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
