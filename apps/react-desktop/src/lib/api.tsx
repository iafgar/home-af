import { failure, success, type Result } from "@/lib/result";
import type { InmuebleInput, InmuebleSearch } from "@shared/schemas";

export const getClientAuthToken = () => {
    return localStorage.getItem("access_token");
}

export const getClientRefreshToken = () => {
    return localStorage.getItem("refresh_token");
}

export const saveClientTokens = (access_token: string, refresh_token: string) => {
    localStorage.setItem("access_token", access_token);
    localStorage.setItem("refresh_token", refresh_token);
}

export const removeClientAuthToken = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
}

export const validateAuthToken = () => {
    return null;
}

type UsersSessionData = {
    userId: string;
    accessToken: string;
    refreshToken: string;
};

async function authFetch(path: string, options: RequestInit = {}): Promise<Response> {
    const res = await fetch(path, {
        ...options,
        headers: {
            ...options.headers,
            Authorization: `Bearer ${getClientAuthToken()}`,
        },
    });

    if (res.status === 401) {
        const refreshResult = await ApiEndpoints.v1.users.refresh();
        if (refreshResult.isSuccess) {
            return fetch(path, {
                ...options,
                headers: {
                    ...options.headers,
                    Authorization: `Bearer ${getClientAuthToken()}`,
                },
            });
        }
        removeClientAuthToken();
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
                    return success({
                        userId: String(data.user_id),
                        accessToken: data.access_token,
                        refreshToken: data.refresh_token,
                    });
                } catch (e) {
                    return failure(new Error("Error en el servidor."))
                }

            },
            refresh: async (): Promise<Result<null, Error>> => {
                const refresh_token = getClientRefreshToken();
                if (!refresh_token) return failure(new Error("No refresh token."));

                try {
                    const data = await fetch("/api/v1/users/refresh", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ refresh_token }),
                    }).then(r => r.json());

                    if (!data.success) {
                        removeClientAuthToken();
                        return failure(new Error(data.message));
                    }

                    saveClientTokens(data.access_token, data.refresh_token);
                    return success(null);
                } catch (e) {
                    return failure(new Error("Error en el servidor."));
                }
            },
            ping: async (): Promise<Result<null, Error>> => {
                const data = await authFetch("/api/v1/users/ping", { method: "POST" }).then(r => r.json());
                if (!data.success) {
                    return failure(new Error("Credenciales inválidas."));
                }
                return success(null);
            },
            logout: async (): Promise<Result<null, Error>> => {
                const refresh_token = getClientRefreshToken();
                const data = await fetch("/api/v1/users/logout", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${getClientAuthToken()}`,
                    },
                    body: JSON.stringify({ refresh_token }),
                }).then(r => r.json());
                if (!data.success) {
                    return failure(new Error("some error."))
                }
                removeClientAuthToken();
                return success(null);
            },
        },
        uploads: {
            list: async () => {
                const data = await fetch("/api/v1/uploads/list", {
                    method: "GET",
                    headers: { "Authorization": `Bearer ${getClientAuthToken()}` },
                }).then(r => r.json());
                if (!data.success) return failure(new Error("Error en el servidor."));
                return success(data.uploads);
            },
            new: async (file: File) => {
                const formData = new FormData();
                formData.append("file", file);
                const data = await fetch("/api/v1/uploads/new", {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${getClientAuthToken()}`,
                    },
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
                // Público puro: NUNCA envía el token. La página pública no puede
                // contaminarse con drafts/privados aunque haya sesión activa.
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
                const data = await fetch("/api/v1/inmuebles/list/all", {
                    method: "GET",
                    headers: { "Authorization": `Bearer ${getClientAuthToken()}` },
                }).then(r => r.json());
                if (!data.success) return failure(new Error("Error en el servidor."));
                return success(data.inmuebles);
            },
            get: async (id: string) => {
                const data = await fetch(`/api/v1/inmuebles/${id}`, {
                    method: "GET",
                    headers: { "Authorization": `Bearer ${getClientAuthToken()}` },
                }).then(r => r.json());
                if (!data.success) return failure(new Error("Error en el servidor."));
                return success(data.inmueble);
            },
            save: async (inmueble: InmuebleInput) => {
                const data = await fetch(`/api/v1/inmuebles/new`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${getClientAuthToken()}`
                    },
                    body: JSON.stringify(inmueble),
                }).then(r => r.json());
                if (!data.success) {
                    return failure(data);
                }
                return success(data);
            },
            update: async (id: string, inmueble: InmuebleInput) => {
                const data = await fetch(`/api/v1/inmuebles/${id}`, {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${getClientAuthToken()}`,
                    },
                    body: JSON.stringify(inmueble),
                }).then(r => r.json());
                if (!data.success) {
                    return failure(data);
                }
                return success(data);
            },
        },
    },
}