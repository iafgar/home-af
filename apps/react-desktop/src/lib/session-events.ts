//
// Señales de sesión entre la capa de API y el resto de la app.
//
// Este módulo no importa nada para que `api.tsx` pueda emitir sin crear un
// ciclo con `session.ts`. `main.tsx` escucha y reacciona (limpiar perfil y
// volver a login).
//

const EXPIRED_EVENT = "home-af:session-expired";

// Mientras la sesión se está cerrando (logout propio o revocación remota) se
// descartan los toasts de error: los 401 que lleguen son consecuencia de la
// revocación, no fallos que el usuario deba ver.
let sessionEnding = false;

export function markSessionEnding(): void {
    sessionEnding = true;
}

export function isSessionEnding(): boolean {
    return sessionEnding;
}

// La app es una SPA: `window` siempre existe cuando estas funciones se llaman.
export function emitSessionExpired(): void {
    sessionEnding = true;
    window.dispatchEvent(new Event(EXPIRED_EVENT));
}

export function onSessionExpired(handler: () => void): () => void {
    window.addEventListener(EXPIRED_EVENT, handler);
    return () => window.removeEventListener(EXPIRED_EVENT, handler);
}

// Varias peticiones pueden recibir 401 a la vez (p.ej. StrictMode monta los
// efectos dos veces). El listener usa este latch para redirigir una sola vez.
let expiredHandled = false;

export function consumeSessionExpired(): boolean {
    if (expiredHandled) return false;
    expiredHandled = true;
    return true;
}

export function resetSessionExpired(): void {
    expiredHandled = false;
    sessionEnding = false;
}

//
// Multi-pestaña: al cerrar sesión en una pestaña, las demás deben volver a
// login. La cookie es compartida, pero el perfil cacheado es por pestaña.
//

const CHANNEL_NAME = "home-af:session";

function getChannel(): BroadcastChannel | null {
    if (typeof BroadcastChannel === "undefined") return null;
    return new BroadcastChannel(CHANNEL_NAME);
}

export function broadcastLogout(): void {
    sessionEnding = true;
    try {
        getChannel()?.postMessage("logout");
    } catch {
        // Sin BroadcastChannel no pasa nada: cada pestaña expira por su cuenta.
    }
}

export function onRemoteLogout(handler: () => void): () => void {
    const channel = getChannel();
    if (channel == null) return () => {};

    const listener = (event: MessageEvent) => {
        if (event.data === "logout") handler();
    };
    channel.addEventListener("message", listener);

    return () => {
        channel.removeEventListener("message", listener);
        channel.close();
    };
}
