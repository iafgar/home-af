#!/usr/bin/env node
//
// Reset completo de la base D1 local de los workers.
//
//   npm run db:reset                 # pide confirmación
//   npm run db:reset -- --yes        # sin confirmación
//   npm run db:reset -- --yes --no-demo
//   npm run db:reset -- --yes --kill # detiene un wrangler dev en el puerto
//
// Borra .wrangler (D1 + R2 local + manifiesto de imágenes), aplica todas las
// migraciones y ejecuta el seed local.
import { parseArgs } from "node:util";
import { createInterface } from "node:readline/promises";
import { rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { APP_ROOT, runMigrations } from "./lib/wrangler.mjs";
import { isPortBusy, stopPortServer } from "./lib/dev-server.mjs";
import { seed } from "./seed.mjs";

function usage() {
    console.log(`Recrea la base D1 local desde cero: borra .wrangler, migra y siembra.

Uso:
  npm run db:reset [opciones]

Opciones:
  -y, --yes        No pedir confirmación
  -k, --kill       Detener el servidor que esté usando el puerto
      --no-demo    No cargar imágenes ni inmuebles demo
      --port <n>   Puerto del dev server local (default: 3000)
  -h, --help       Muestra esta ayuda

Esto borra TODA la base local y los uploads de R2 local. No toca la D1 ni el
R2 remotos.
`);
}

async function confirm() {
    if (!process.stdin.isTTY) {
        throw new Error("usá --yes para confirmar en un entorno no interactivo.");
    }
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
        const answer = await rl.question(
            `Esto borrará TODA la base local (${join(APP_ROOT, ".wrangler")}). ¿Continuar? [y/N] `,
        );
        return /^y(es)?$/i.test(answer.trim());
    } finally {
        rl.close();
    }
}

async function main() {
    let values;
    try {
        values = parseArgs({
            args: process.argv.slice(2),
            allowPositionals: false,
            strict: true,
            options: {
                yes: { type: "boolean", short: "y", default: false },
                kill: { type: "boolean", short: "k", default: false },
                "no-demo": { type: "boolean", default: false },
                port: { type: "string", default: "3000" },
                help: { type: "boolean", short: "h", default: false },
            },
        }).values;
    } catch (error) {
        console.error(`Error: ${error.message}\n`);
        usage();
        process.exit(2);
    }

    if (values.help) {
        usage();
        return;
    }

    const port = Number(values.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(`puerto inválido "${values.port}".`);
    }

    const portBusy = await isPortBusy(port);
    if (portBusy && !values.kill) {
        throw new Error(
            `el puerto ${port} está en uso (¿wrangler dev?). ` +
            "Detené el servidor o usá --kill.",
        );
    }

    if (!values.yes && !(await confirm())) {
        console.log("Cancelado.");
        return;
    }

    if (portBusy) {
        console.log(`→ Deteniendo el servidor en :${port}…`);
        await stopPortServer(port);
    }

    console.log("→ Borrando .wrangler (D1 + R2 local + manifiesto de imágenes)…");
    rmSync(join(APP_ROOT, ".wrangler"), { recursive: true, force: true });

    console.log("→ Aplicando migraciones…");
    runMigrations({ remote: false });

    await seed({
        remote: false,
        noDemo: values["no-demo"],
        port,
        kill: false,
    });

    console.log("\n✔ Base local recreada.");
    console.log("  Arranca con: npm run dev:api");
}

const isMain = process.argv[1] != null &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
    main().catch((error) => {
        console.error(`Error: ${error.message}`);
        process.exit(1);
    });
}
