import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { ACCESS_TOKEN_TTL_S, REFRESH_TOKEN_TTL_MS } from "./auth";

//
// Los tokens viajan en cookies HttpOnly: JS (y por tanto un XSS) no puede
// leerlos. SameSite=Strict evita que un sitio externo los adjunte (CSRF).
// Los paths están restringidos para que cada cookie solo llegue donde hace
// falta: el refresh token únicamente a /api/v1/users/*.
//

export const ACCESS_COOKIE = "access_token";
export const REFRESH_COOKIE = "refresh_token";

const ACCESS_COOKIE_PATH = "/api/v1";
const REFRESH_COOKIE_PATH = "/api/v1/users";

// En producción (https) Secure=true; en `wrangler dev` (http) se omite para
// que el navegador acepte la cookie.
function isSecure(c: Context): boolean {
    return c.req.url.startsWith("https://");
}

export function readAccessToken(c: Context): string | null {
    return getCookie(c, ACCESS_COOKIE) ?? null;
}

export function readRefreshToken(c: Context): string | null {
    return getCookie(c, REFRESH_COOKIE) ?? null;
}

export function setAuthCookies(
    c: Context,
    tokens: { access_token: string; refresh_token: string },
): void {
    const secure = isSecure(c);
    setCookie(c, ACCESS_COOKIE, tokens.access_token, {
        httpOnly: true,
        secure,
        sameSite: "Strict",
        path: ACCESS_COOKIE_PATH,
        maxAge: ACCESS_TOKEN_TTL_S,
    });
    setCookie(c, REFRESH_COOKIE, tokens.refresh_token, {
        httpOnly: true,
        secure,
        sameSite: "Strict",
        path: REFRESH_COOKIE_PATH,
        maxAge: Math.floor(REFRESH_TOKEN_TTL_MS / 1000),
    });
}

export function clearAuthCookies(c: Context): void {
    const secure = isSecure(c);
    deleteCookie(c, ACCESS_COOKIE, {
        httpOnly: true,
        secure,
        sameSite: "Strict",
        path: ACCESS_COOKIE_PATH,
    });
    deleteCookie(c, REFRESH_COOKIE, {
        httpOnly: true,
        secure,
        sameSite: "Strict",
        path: REFRESH_COOKIE_PATH,
    });
}
