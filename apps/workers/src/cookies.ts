import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { SESSION_TTL_S } from "./auth";

//
// La sesión viaja en una sola cookie HttpOnly. JS (y por tanto un XSS) no
// puede leerla. SameSite=Strict evita que un sitio externo la adjunte (CSRF).
// El path se limita a la API para no enviarla al servir el SPA.
//

export const SESSION_COOKIE = "session_token";

const SESSION_COOKIE_PATH = "/api/v1";

// En producción (https) Secure=true; en `wrangler dev` (http) se omite para
// que el navegador acepte la cookie.
function isSecure(c: Context): boolean {
    return c.req.url.startsWith("https://");
}

export function readSessionToken(c: Context): string | null {
    return getCookie(c, SESSION_COOKIE) ?? null;
}

export function setSessionCookie(c: Context, token: string): void {
    setCookie(c, SESSION_COOKIE, token, {
        httpOnly: true,
        secure: isSecure(c),
        sameSite: "Strict",
        path: SESSION_COOKIE_PATH,
        maxAge: SESSION_TTL_S,
    });
}

export function clearSessionCookie(c: Context): void {
    deleteCookie(c, SESSION_COOKIE, {
        httpOnly: true,
        secure: isSecure(c),
        sameSite: "Strict",
        path: SESSION_COOKIE_PATH,
    });
}
