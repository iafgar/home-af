import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState, type FormEvent } from 'react'
import { ApiEndpoints } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { invalidateProfile } from '@/lib/session'
import { useToast } from '@/lib/toast-context'
import type { UserProfile, UserSessionInfo } from '@shared/schemas'
import { PageHeader } from '@/components/ui/page-header'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FormError, Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { ListSkeleton } from '@/components/ui/skeleton'
import { LockIcon, ShieldCheckIcon, UserIcon } from '@/components/icons'

// Etiqueta corta para la lista de sesiones (el user-agent completo es largo).
function deviceLabel(userAgent: string | null): string {
  if (!userAgent) return "Dispositivo desconocido";

  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /Firefox\//.test(userAgent)
      ? "Firefox"
      : /Chrome\//.test(userAgent)
        ? "Chrome"
        : /Safari\//.test(userAgent)
          ? "Safari"
          : "Navegador";

  const os = /Windows/.test(userAgent)
    ? "Windows"
    : /Mac OS X|Macintosh/.test(userAgent)
      ? "macOS"
      : /Android/.test(userAgent)
        ? "Android"
        : /iPhone|iPad/.test(userAgent)
          ? "iOS"
          : /Linux/.test(userAgent)
            ? "Linux"
            : "";

  return os ? `${browser} en ${os}` : browser;
}

export const Route = createFileRoute('/dash/_authenticated/account')({
  component: RouteComponent,
})

function RouteComponent() {
  const { profile: initialProfile } = Route.useRouteContext();
  const { toast } = useToast();

  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  const reloadSessions = async () => {
    const result = await ApiEndpoints.v1.users.sessions();
    if (!result.isSuccess) {
      toast({
        variant: "error",
        message: "No se pudieron cargar las sesiones.",
        description: result.error.message,
      });
      return;
    }
    setSessions(result.value);
  };

  useEffect(() => {
    const fetchSessions = async () => {
      const result = await ApiEndpoints.v1.users.sessions();
      setSessionsLoading(false);
      if (!result.isSuccess) {
        toast({
          variant: "error",
          message: "No se pudieron cargar las sesiones.",
          description: result.error.message,
        });
        return;
      }
      setSessions(result.value);
    };
    void fetchSessions();
  }, [toast]);

  // Cambio de correo
  const [email, setEmail] = useState(initialProfile.email);
  const [emailPassword, setEmailPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSaving, setEmailSaving] = useState(false);

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setEmailSaving(true);

    const result = await ApiEndpoints.v1.users.changeEmail(email, emailPassword);
    setEmailSaving(false);
    if (!result.isSuccess) {
      setEmailError(result.error.message);
      return;
    }

    setProfile((p) => ({ ...p, email }));
    setEmailPassword("");
    // El perfil cacheado tiene el correo viejo: se invalida para que la
    // próxima navegación lo vuelva a pedir.
    invalidateProfile();
    toast({ variant: "success", message: "Correo actualizado." });
  };

  // Cambio de contraseña
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaving, setPasswordSaving] = useState(false);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError("La nueva contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Las contraseñas nuevas no coinciden.");
      return;
    }

    setPasswordSaving(true);
    const result = await ApiEndpoints.v1.users.changePassword(currentPassword, newPassword);
    setPasswordSaving(false);
    if (!result.isSuccess) {
      setPasswordError(result.error.message);
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    toast({
      variant: "success",
      message: "Contraseña actualizada.",
      description: "Las demás sesiones se cerraron.",
    });
    void reloadSessions();
  };

  // Sesiones
  const hasOtherSessions = sessions.some((s) => !s.current);

  const handleRevoke = async (id: number | bigint) => {
    const result = await ApiEndpoints.v1.users.revokeSession(id);
    if (!result.isSuccess) {
      toast({ variant: "error", message: "No se pudo cerrar la sesión.", description: result.error.message });
      return;
    }
    void reloadSessions();
  };

  const handleLogoutAll = async () => {
    const result = await ApiEndpoints.v1.users.logoutAll();
    if (!result.isSuccess) {
      toast({ variant: "error", message: "No se pudieron cerrar las sesiones.", description: result.error.message });
      return;
    }
    toast({ variant: "success", message: "Se cerraron las demás sesiones." });
    void reloadSessions();
  };

  return (
    <div>
      <PageHeader
        eyebrow="Cuenta"
        title="Mi cuenta"
        description="Gestiona tus datos de acceso y revisa las sesiones abiertas."
      />

      <div className="space-y-6">
        <Card>
          <CardHeader className="flex flex-row items-center gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary ring-1 ring-primary/20">
              <UserIcon size={20} />
            </span>
            <div className="min-w-0">
              <CardTitle>Perfil</CardTitle>
              <CardDescription>Datos de tu cuenta.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-subtle">Usuario</dt>
                <dd className="mt-0.5 text-sm text-foreground">{profile.username}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-subtle">Correo</dt>
                <dd className="mt-0.5 break-all text-sm text-foreground">{profile.email}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-subtle">Rol</dt>
                <dd className="mt-0.5">
                  <Badge tone={profile.role === "admin" ? "primary" : "neutral"}>
                    {profile.role === "admin" ? "Administrador" : "Usuario"}
                  </Badge>
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-subtle">Miembro desde</dt>
                <dd className="mt-0.5 text-sm text-foreground">{formatDate(profile.created_at, "s")}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        {/* Formularios a la izquierda, sesiones a la derecha (en pantallas anchas). */}
        <div className="grid items-start gap-6 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-3">
            <Card>
              <CardHeader>
                <CardTitle>Cambiar correo</CardTitle>
                <CardDescription>Te pedimos tu contraseña actual para confirmar el cambio.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleEmailSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Nuevo correo" htmlFor="account-email">
                      <Input
                        id="account-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        leadingIcon={<UserIcon size={16} />}
                      />
                    </Field>
                    <Field label="Contraseña actual" htmlFor="account-email-password">
                      <Input
                        id="account-email-password"
                        type="password"
                        value={emailPassword}
                        onChange={(e) => setEmailPassword(e.target.value)}
                        placeholder="••••••••"
                        autoComplete="current-password"
                        required
                        leadingIcon={<LockIcon size={16} />}
                      />
                    </Field>
                  </div>
                  {emailError && <FormError>{emailError}</FormError>}
                  <Button type="submit" loading={emailSaving} loadingText="Guardando…">
                    Guardar correo
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Cambiar contraseña</CardTitle>
                <CardDescription>Al cambiarla, tus demás sesiones se cerrarán.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handlePasswordSubmit} className="space-y-4">
                  <Field label="Contraseña actual" htmlFor="account-current-password">
                    <Input
                      id="account-current-password"
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      required
                      leadingIcon={<LockIcon size={16} />}
                    />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Nueva contraseña" htmlFor="account-new-password">
                      <Input
                        id="account-new-password"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Mínimo 8 caracteres"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        leadingIcon={<LockIcon size={16} />}
                      />
                    </Field>
                    <Field label="Confirmar nueva contraseña" htmlFor="account-confirm-password">
                      <Input
                        id="account-confirm-password"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        autoComplete="new-password"
                        required
                        leadingIcon={<LockIcon size={16} />}
                      />
                    </Field>
                  </div>
                  {passwordError && <FormError>{passwordError}</FormError>}
                  <Button type="submit" loading={passwordSaving} loadingText="Guardando…">
                    Cambiar contraseña
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheckIcon size={18} className="text-primary" />
                  Sesiones activas
                </CardTitle>
                <CardDescription>Dispositivos con una sesión abierta en tu cuenta.</CardDescription>
              </CardHeader>
              <CardContent>
                {sessionsLoading ? (
                  <ListSkeleton rows={3} />
                ) : sessions.length === 0 ? (
                  <EmptyState
                    icon={<ShieldCheckIcon size={22} />}
                    title="No hay sesiones activas"
                    description="Inicia sesión desde otro dispositivo para verlo aquí."
                    className="border-0 bg-transparent px-2 py-8"
                  />
                ) : (
                  <ul className="space-y-2">
                    {sessions.map((session) => (
                      <li
                        key={String(session.id)}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted/40 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 text-sm text-foreground">
                            {deviceLabel(session.user_agent)}
                            {session.current && (
                              <Badge tone="success">Esta sesión</Badge>
                            )}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            Último uso el {formatDate(session.last_used_at, "s")} · expira el{" "}
                            {formatDate(session.expires_at, "s")}
                          </p>
                        </div>
                        {!session.current && (
                          <Button
                            type="button"
                            variant="linkDanger"
                            onClick={() => handleRevoke(session.id)}
                            className="shrink-0 text-danger"
                          >
                            Cerrar
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-4 flex justify-end border-t border-border pt-4">
                  <Button
                    type="button"
                    variant="linkDanger"
                    onClick={handleLogoutAll}
                    disabled={!hasOtherSessions || sessionsLoading}
                    className="text-danger"
                  >
                    Cerrar todas las demás sesiones
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
