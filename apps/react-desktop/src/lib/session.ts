import { ApiEndpoints } from "@/lib/api";
import { resetSessionExpired } from "@/lib/session-events";
import type { UserProfile } from "@shared/schemas";

//
// El beforeLoad de TanStack Router corre en cada navegación (y también en
// los preloads de links), así que llamar a me() en cada una genera tráfico
// redundante. Con este cache en memoria se hace ~1 request por carga de
// página completa y luego se reutiliza el perfil durante TTL.
//
// El perfil solo aporta datos que cambian poco (rol, username, email). La
// validación de la sesión la hace el servidor en cada petición autenticada;
// si la cookie ya no vale, authFetch emite "session-expired" y la app vuelve
// a login.
//

const PROFILE_TTL_MS = 5 * 60 * 1000;

let cache: { profile: UserProfile; at: number } | null = null;

export function invalidateProfile() {
    cache = null;
}

export async function getCachedProfile(): Promise<UserProfile | null> {
    if (cache != null && Date.now() - cache.at < PROFILE_TTL_MS) {
        return cache.profile;
    }

    const result = await ApiEndpoints.v1.users.me();
    if (!result.isSuccess) {
        cache = null;
        return null;
    }

    // Hay sesión válida: si veníamos de un cierre fallido, se reactivan los
    // toasts de error y la redirección por 401.
    resetSessionExpired();
    cache = { profile: result.value, at: Date.now() };
    return result.value;
}
