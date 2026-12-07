// Ciclo de vida de `wrangler dev` para los seeds.
//
// - Reutiliza un servidor que ya esté respondiendo en el puerto.
// - Solo arranca/para el servidor si el script es el dueño.
// - Mata el grupo de procesos para que no quede el workerd hijo colgado.
import { execFileSync, spawn } from "node:child_process";
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { APP_ROOT, REPO_ROOT, WRANGLER, assertWrangler } from "./wrangler.mjs";

const READY_TIMEOUT_MS = 60_000;
const STOP_TIMEOUT_MS = 8_000;

export function isPortBusy(port) {
    return new Promise((resolve) => {
        const socket = connect({ host: "127.0.0.1", port });
        const finish = (busy) => {
            socket.destroy();
            resolve(busy);
        };
        socket.once("connect", () => finish(true));
        socket.once("error", () => finish(false));
        socket.setTimeout(500, () => finish(false));
    });
}

export async function isAppReady(port) {
    try {
        await fetch(`http://127.0.0.1:${port}/api/v1/users/me`, {
            signal: AbortSignal.timeout(1000),
        });
        return true;
    } catch {
        return false;
    }
}

function killPort(port) {
    try {
        execFileSync("bash", [join(REPO_ROOT, "tools", "kill-port.sh"), String(port)], {
            stdio: "ignore",
        });
    } catch {
        // Si no se puede usar el helper, el llamador verifica el puerto.
    }
}

async function waitPortFree(port, timeoutMs = STOP_TIMEOUT_MS) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        if (!(await isPortBusy(port))) return true;
        await sleep(200);
    }
    return !(await isPortBusy(port));
}

function tail(file, lines = 40) {
    try {
        return readFileSync(file, "utf8").trimEnd().split("\n").slice(-lines).join("\n");
    } catch {
        return "";
    }
}

function requireBuild() {
    const index = join(REPO_ROOT, "apps", "react-desktop", "dist", "index.html");
    if (!existsSync(index)) {
        throw new Error(
            "no existe apps/react-desktop/dist. Ejecuta `npm run build` antes de arrancar el servidor.",
        );
    }
}

function signalGroup(child, signal) {
    try {
        process.kill(-child.pid, signal);
        return true;
    } catch {
        try {
            child.kill(signal);
            return true;
        } catch {
            return false;
        }
    }
}

export async function startDevServer({ port = 3000 } = {}) {
    assertWrangler();
    requireBuild();

    const dir = mkdtempSync(join(tmpdir(), "home-af-dev-"));
    const logFile = join(dir, "wrangler.log");
    const fd = openSync(logFile, "a");

    const child = spawn(WRANGLER, ["dev", "--port", String(port)], {
        cwd: APP_ROOT,
        stdio: ["ignore", fd, fd],
        detached: true, // permite matar el grupo entero (wrangler + workerd)
    });
    closeSync(fd);

    const deadline = Date.now() + READY_TIMEOUT_MS;
    while (Date.now() < deadline) {
        if (child.exitCode != null) {
            const log = tail(logFile);
            await stopDevServer({ started: true, child, port, logDir: dir });
            throw new Error(`wrangler dev terminó antes de estar listo.\n${log}`);
        }
        if (await isAppReady(port)) {
            return { started: true, child, port, logFile, logDir: dir };
        }
        await sleep(500);
    }

    const log = tail(logFile);
    await stopDevServer({ started: true, child, port, logDir: dir });
    throw new Error(`wrangler dev no respondió en :${port} tras 60s.\n${log}`);
}

export async function stopDevServer(handle) {
    if (!handle?.started) return;

    const { child, port, logDir } = handle;
    signalGroup(child, "SIGTERM");

    if (!(await waitPortFree(port))) {
        signalGroup(child, "SIGKILL");
        killPort(port);
        await waitPortFree(port);
    }

    if (logDir) {
        try {
            rmSync(logDir, { recursive: true, force: true });
        } catch {
            // El log es temporal; si no se puede borrar, no es fatal.
        }
    }
}

// Reutiliza el servidor si ya responde; si `kill` está activo, lo reinicia.
export async function ensureDevServer({ port = 3000, kill = false } = {}) {
    if (await isPortBusy(port)) {
        if (await isAppReady(port)) {
            if (!kill) return { started: false, port };
            killPort(port);
            await waitPortFree(port);
        } else if (kill) {
            killPort(port);
            await waitPortFree(port);
        } else {
            throw new Error(
                `el puerto ${port} está ocupado por otro proceso. ` +
                "Detenelo manualmente, usá --kill o elegí otro --port.",
            );
        }
    }

    return startDevServer({ port });
}

// Para `reset`: detiene cualquier servidor que esté usando el puerto.
export async function stopPortServer(port = 3000) {
    if (!(await isPortBusy(port))) return false;
    killPort(port);
    if (!(await waitPortFree(port))) {
        throw new Error(`no se pudo liberar el puerto ${port}.`);
    }
    return true;
}
