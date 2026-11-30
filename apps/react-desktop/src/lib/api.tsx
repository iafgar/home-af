import { failure, success, type Result } from "@/lib/result";
import { emitSessionExpired } from "@/lib/session-events";
import type {
    InmuebleInput,
    InmuebleSearch,
    InmuebleVisibilityUpdate,
    TrashInmueble,
    TrashUpload,
    UserProfile,
    UserRole,
    UserSessionInfo,
} from "@shared/schemas";

// La sesión vive en una cookie HttpOnly: el frontend nunca la lee ni la envía
// en headers. Las peticiones al mismo origen la incluyen automáticamente
// (fetch usa credentials: "same-origin" por defecto).

type UsersSessionData = {
    userId: string;
};

async function authFetch(path: string, options: RequestInit = {}): Promise<Response> {
    const res = await fetch(path, options);

    // 401 = cookie ausente, sesión revocada o expirada. No hay refresh que
    // hacer: se avisa a la app para que limpie su estado y vuelva a login.
    if (res.status === 401) {
        emitSessionExpired();
    }

    return res;
}

export const ApiEndpoints = {
    v1: {
        users: {
            login: async (username: string, password: string): Promise<Result<UsersSessionData, Error>> => {
                try {
                    const data = await fetch("/api/v1/users/login", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ username, password }),
                    }).then(r => r.json());

                    if (!data.success) return failure(new Error(data.message));
                    return success({ userId: String(data.user_id) });
                } catch {
                    return failure(new Error("Error en el servidor."))
                }

            },
            me: async (): Promise<Result<UserProfile, Error>> => {
                const res = await authFetch("/api/v1/users/me", { method: "GET" });
                const data = await res.json();
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success(data.user);
            },
            changeEmail: async (email: string, current_password: string): Promise<Result<null, Error>> => {
                const res = await authFetch("/api/v1/users/me/email", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, current_password }),
                });
                const data = await res.json();
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success(null);
            },
            changePassword: async (current_password: string, new_password: string): Promise<Result<null, Error>> => {
                const res = await authFetch("/api/v1/users/me/password", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ current_password, new_password }),
                });
                const data = await res.json();
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success(null);
            },
            sessions: async (): Promise<Result<UserSessionInfo[], Error>> => {
                const res = await authFetch("/api/v1/users/me/sessions", { method: "GET" });
                const data = await res.json();
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success(data.sessions);
            },
            revokeSession: async (id: number | bigint): Promise<Result<null, Error>> => {
                const res = await authFetch(`/api/v1/users/me/sessions/${id}`, { method: "DELETE" });
                const data = await res.json();
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success(null);
            },
            logoutAll: async (): Promise<Result<null, Error>> => {
                const res = await authFetch("/api/v1/users/logout-all", { method: "POST" });
                const data = await res.json();
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success(null);
            },
            logout: async (): Promise<Result<null, Error>> => {
                // El servidor invalida la sesión y borra las cookies.
                try {
                    const data = await fetch("/api/v1/users/logout", {
                        method: "POST",
                    }).then(r => r.json());
                    if (!data.success) {
                        return failure(new Error("No se pudo cerrar la sesión."))
                    }
                    return success(null);
                } catch {
                    return failure(new Error("Error en el servidor."));
                }
            },
        },
        admin: {
            users: async (): Promise<Result<UserProfile[], Error>> => {
                const res = await authFetch("/api/v1/admin/users", { method: "GET" });
                const data = await res.json();
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success(data.users);
            },
            setRole: async (id: number | bigint, role: UserRole): Promise<Result<null, Error>> => {
                const res = await authFetch(`/api/v1/admin/users/${id}/role`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ role }),
                });
                const data = await res.json();
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success(null);
            },
        },
        uploads: {
            list: async () => {
                const data = await authFetch("/api/v1/uploads/list", {
                    method: "GET",
                }).then(r => r.json());
                if (!data.success) return failure(new Error("Error en el servidor."));
                return success(data.uploads);
            },
            new: async (file: File) => {
                const formData = new FormData();
                formData.append("file", file);
                const data = await authFetch("/api/v1/uploads/new", {
                    method: "POST",
                    body: formData,
                }).then(r => r.json());
                //console.log(data);
                if (!data.success) {
                    return failure(new Error("some error"));
                }
                return success(data.uploads.id);
            },
        },
        inmuebles: {
            list: async (params?: InmuebleSearch) => {
                // Público puro: aunque la cookie de sesión viaje sola (es
                // HttpOnly y se adjunta a todo /api/v1), este endpoint la
                // ignora, así que la página pública nunca se contamina con
                // drafts/privados.
                const qs = params == null
                    ? ""
                    : new URLSearchParams(
                        Object.entries(params)
                            .filter(([, v]) => v != null && v !== "")
                            .map(([k, v]) => [k, String(v)]),
                    ).toString();

                const data = await fetch(`/api/v1/inmuebles/list${qs.length > 0 ? `?${qs}` : ""}`, {
                    method: "GET",
                }).then(r => r.json());
                if (!data.success) return failure(new Error("Error en el servidor."));
                return success(data.inmuebles);
            },
            listAll: async () => {
                // Dashboard: todos los no borrados (incluye drafts y privados).
                const data = await authFetch("/api/v1/inmuebles/list/all", {
                    method: "GET",
                }).then(r => r.json());
                if (!data.success) return failure(new Error("Error en el servidor."));
                return success(data.inmuebles);
            },
            get: async (id: string) => {
                const data = await authFetch(`/api/v1/inmuebles/${id}`, {
                    method: "GET",
                }).then(r => r.json());
                if (!data.success) return failure(new Error("Error en el servidor."));
                return success(data.inmueble);
            },
            save: async (inmueble: InmuebleInput) => {
                const data = await authFetch(`/api/v1/inmuebles/new`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(inmueble),
                }).then(r => r.json());
                if (!data.success) {
                    return failure(data);
                }
                return success(data);
            },
            update: async (id: string, inmueble: InmuebleInput) => {
                const data = await authFetch(`/api/v1/inmuebles/${id}`, {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(inmueble),
                }).then(r => r.json());
                if (!data.success) {
                    return failure(data);
                }
                return success(data);
            },
            remove: async (id: string): Promise<Result<null, Error>> => {
                const data = await authFetch(`/api/v1/inmuebles/${id}`, {
                    method: "DELETE",
                }).then(r => r.json());
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success(null);
            },
            setVisibility: async (
                id: string,
                visibility: InmuebleVisibilityUpdate["visibility"],
            ): Promise<Result<null, Error>> => {
                const data = await authFetch(`/api/v1/inmuebles/${id}/visibility`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ visibility }),
                }).then(r => r.json());
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success(null);
            },
        },
        trash: {
            list: async (): Promise<Result<{
                grace_seconds: number;
                inmuebles: TrashInmueble[];
                uploads: TrashUpload[];
            }, Error>> => {
                const res = await authFetch("/api/v1/trash", { method: "GET" });
                const data = await res.json();
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success({
                    grace_seconds: data.grace_seconds,
                    inmuebles: data.inmuebles,
                    uploads: data.uploads,
                });
            },
            restoreInmueble: async (id: number | bigint): Promise<Result<null, Error>> => {
                const data = await authFetch(`/api/v1/trash/inmuebles/${id}/restore`, {
                    method: "POST",
                }).then(r => r.json());
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success(null);
            },
            restoreUpload: async (id: number | bigint): Promise<Result<null, Error>> => {
                const data = await authFetch(`/api/v1/trash/uploads/${id}/restore`, {
                    method: "POST",
                }).then(r => r.json());
                if (!data.success) {
                    return failure(new Error(data.message ?? "Error en el servidor."));
                }
                return success(null);
            },
        },
    },
}
