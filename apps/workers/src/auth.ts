import { sign, verify } from "hono/jwt";

//
// Hash de contraseñas: PBKDF2 (SHA-256) vía Web Crypto.
// bcrypt no está disponible en Workers, y PBKDF2 es nativo y suficiente.
// Formato almacenado: pbkdf2$<iteraciones>$<salt_hex>$<hash_hex>
//

const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const KEY_BYTES = 32;

function toHex(buf: ArrayBuffer | Uint8Array): string {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) {
        out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
}

async function deriveBits(password: string, salt: Uint8Array, iterations: number, keyLengthBytes: number): Promise<string> {
    const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(password),
        "PBKDF2",
        false,
        ["deriveBits"],
    );
    const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", hash: "SHA-256", salt, iterations },
        key,
        keyLengthBytes * 8,
    );
    return toHex(bits);
}

export async function hashPassword(password: string): Promise<string> {
    const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
    const hash = await deriveBits(password, salt, PBKDF2_ITERATIONS, KEY_BYTES);
    return `pbkdf2$${PBKDF2_ITERATIONS}$${toHex(salt)}$${hash}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
    const [scheme, iterationsStr, saltHex, hashHex] = stored.split("$");
    if (scheme !== "pbkdf2" || !iterationsStr || !saltHex || !hashHex) return false;
    const iterations = Number.parseInt(iterationsStr, 10);
    if (!Number.isInteger(iterations) || iterations < 1) return false;
    const hash = await deriveBits(password, fromHex(saltHex), iterations, hashHex.length / 2);
    return hash === hashHex;
}

//
// Access tokens: JWT HS256 corto (~15 min) firmado con JWT_SECRET.
//

export type AccessTokenPayload = {
    sub: number; // user_id
    role: string;
    username: string;
    iat: number;
    exp: number;
};

const ACCESS_TOKEN_TTL_S = 15 * 60;
export { ACCESS_TOKEN_TTL_S };

export async function signAccessToken(
    secret: string,
    userId: number,
    role: string,
    username: string,
): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    return sign(
        { sub: userId, role, username, iat: now, exp: now + ACCESS_TOKEN_TTL_S },
        secret,
    );
}

export async function verifyAccessToken(secret: string, token: string): Promise<AccessTokenPayload | null> {
    try {
        const payload = await verify(token, secret, "HS256");
        if (typeof payload.sub !== "number") return null;
        return payload as AccessTokenPayload;
    } catch {
        return null;
    }
}

//
// Refresh tokens: opacos, persistidos en user_sessions con status valid/invalid
// (calza con userSessionSchema del frontend). Rotan en cada /refresh.
//

export function generateRefreshToken(): string {
    return toHex(crypto.getRandomValues(new Uint8Array(32)));
}

export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 días
