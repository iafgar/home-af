import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ApiEndpoints } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { invalidateProfile } from '@/lib/session'
import { useToast } from '@/components/toast'
import type { UserProfile, UserSessionInfo } from '@shared/schemas'

export const Route = createFileRoute('/dash/_authenticated/account')({
  component: RouteComponent,
})

const inputClass = "w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-gray-400 focus:ring-2 focus:ring-gray-100";
const labelClass = "mb-1.5 block text-sm text-gray-600";
const primaryButtonClass = "rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-gray-700 disabled:opacity-50";
const linkButtonClass = "text-sm text-red-600 underline underline-offset-2 transition hover:text-red-700 disabled:opacity-50";

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="text-base font-medium text-gray-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function RouteComponent() {
  const { profile: initialProfile } = Route.useRouteContext();
  const { toast } = useToast();

  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  const reloadSessions = async () => {
    const result = await ApiEndpoints.v1.users.sessions();
    if (result.isSuccess) {
      setSessions(result.value);
    }
  };

  useEffect(() => {
    const fetchSessions = async () => {
      const result = await ApiEndpoints.v1.users.sessions();
      setSessionsLoading(false);
      if (result.isSuccess) {
        setSessions(result.value);
      }
    };
    void fetchSessions();
  }, []);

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
    <div className="mx-auto max-w-5xl space-y-6">
      <Section title="Perfil" description="Datos de tu cuenta.">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs uppercase tracking-wide text-gray-400">Usuario</dt>
            <dd className="mt-0.5 text-sm text-gray-800">{profile.username}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-gray-400">Correo</dt>
            <dd className="mt-0.5 text-sm text-gray-800">{profile.email}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-gray-400">Rol</dt>
            <dd className="mt-0.5 text-sm text-gray-800">
              {profile.role === "admin" ? "Administrador" : "Usuario"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-gray-400">Miembro desde</dt>
            <dd className="mt-0.5 text-sm text-gray-800">{formatDate(profile.created_at, "s")}</dd>
          </div>
        </dl>
      </Section>

      {/* Formularios a la izquierda, sesiones a la derecha (en pantallas anchas). */}
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Section title="Cambiar correo" description="Te pedimos tu contraseña actual para confirmar el cambio.">
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="account-email">Nuevo correo</label>
                  <input
                    id="account-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="account-email-password">Contraseña actual</label>
                  <input
                    id="account-email-password"
                    type="password"
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className={inputClass}
                  />
                </div>
              </div>
              {emailError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{emailError}</p>
              )}
              <button type="submit" disabled={emailSaving} className={primaryButtonClass}>
                {emailSaving ? "Guardando…" : "Guardar correo"}
              </button>
            </form>
          </Section>

          <Section title="Cambiar contraseña" description="Al cambiarla, tus demás sesiones se cerrarán.">
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className={labelClass} htmlFor="account-current-password">Contraseña actual</label>
                <input
                  id="account-current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className={inputClass}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="account-new-password">Nueva contraseña</label>
                  <input
                    id="account-new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    required
                    minLength={8}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="account-confirm-password">Confirmar nueva contraseña</label>
                  <input
                    id="account-confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className={inputClass}
                  />
                </div>
              </div>
              {passwordError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{passwordError}</p>
              )}
              <button type="submit" disabled={passwordSaving} className={primaryButtonClass}>
                {passwordSaving ? "Guardando…" : "Cambiar contraseña"}
              </button>
            </form>
          </Section>
        </div>

        <div className="lg:col-span-2">
          <Section title="Sesiones activas" description="Dispositivos con una sesión abierta en tu cuenta.">
            {sessionsLoading ? (
              <p className="text-sm text-gray-500">Cargando sesiones…</p>
            ) : sessions.length === 0 ? (
              <p className="text-sm text-gray-500">No hay sesiones activas.</p>
            ) : (
              <ul className="space-y-2">
                {sessions.map((session) => (
                  <li
                    key={String(session.id)}
                    className="flex items-center justify-between gap-4 rounded-lg border border-gray-100 px-4 py-3"
                  >
                    <div>
                      <p className="flex flex-wrap items-center gap-2 text-sm text-gray-800">
                        Iniciada el {formatDate(session.created_at, "s")}
                        {session.current && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700">
                            Esta sesión
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-gray-500">
                        Expira el {formatDate(session.expires_at, "ms")}
                      </p>
                    </div>
                    {!session.current && (
                      <button
                        type="button"
                        onClick={() => handleRevoke(session.id)}
                        className={linkButtonClass}
                      >
                        Cerrar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleLogoutAll}
                disabled={!hasOtherSessions}
                className={linkButtonClass}
              >
                Cerrar todas las demás sesiones
              </button>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
