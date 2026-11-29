import { ApiEndpoints, getClientAuthToken, saveClientTokens } from "@/lib/api";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";

export default function Login({ onLoginSuccess }: { onLoginSuccess: string }) {
    const navigate = useNavigate();

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<null | string>(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.ChangeEvent<any>) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        const result = await ApiEndpoints.v1.users.login(username, password);
        if (result.isSuccess) {
            saveClientTokens(result.value.accessToken, result.value.refreshToken);
            localStorage.setItem("user_id", result.value.userId);
            setTimeout(() => navigate({ to: onLoginSuccess }), 500);
        } else {
            setError(result.error.message);
        }

        setLoading(false);
    };

    if (getClientAuthToken()) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50">
                <div className="rounded-xl border border-gray-200 bg-white p-8 text-center shadow-sm">
                    <p className="text-sm text-gray-500">Sesión iniciada. Redireccionando...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-50" >
            <div className="w-full max-w-sm rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
                <div className="mb-6">
                    <h1 className="text-xl font-medium text-gray-900">¡Bienvenido!</h1>
                    <p className="mt-1 text-sm text-gray-500">Inicia sesión con tu cuenta</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="mb-1.5 block text-sm text-gray-600">
                            Usuario
                        </label>
                        <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="tu_usuario"
                            required
                            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-gray-400 focus:ring-2 focus:ring-gray-100"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block text-sm text-gray-600">
                            Contraseña
                        </label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            required
                            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-gray-400 focus:ring-2 focus:ring-gray-100"
                        />
                    </div>

                    {error && (
                        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-lg bg-gray-900 py-2.5 text-sm font-medium text-white transition hover:bg-gray-700 disabled:opacity-50"
                    >
                        {loading ? "Iniciando sesión…" : "Iniciar sesión"}
                    </button>
                </form>
            </div>
        </div >
    );
}