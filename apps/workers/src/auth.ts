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
// Sesión opaca: el token viaja en una cookie HttpOnly y en D1 solo vive su
// hash SHA-256. No hay access/refresh tokens: una sola fila por sesión.
//

// 30 días. La expiración se renueva con el uso (sliding) desde el middleware.
export const SESSION_TTL_S = 30 * 24 * 60 * 60;

export function generateSessionToken(): string {
    return toHex(crypto.getRandomValues(new Uint8Array(32)));
}

export async function hashSessionToken(token: string): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
    return toHex(digest);
}
