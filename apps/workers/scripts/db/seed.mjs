#!/usr/bin/env node
//
// Seed de home-af:
//   1. Crea el admin si falta (idempotente).
//   2. Opcionalmente carga las imágenes e inmuebles de demostración.
//
// Local:
//   npm run db:seed        # admin + demos (arranca/reutiliza wrangler dev)
//   npm run db:seed:admin  # solo admin
//
// Remoto:
//   npm run db:seed:remote # admin; demos si hay API_URL/--api-url
//
// El servidor local se reutiliza si ya está respondiendo; si lo arranca este
// script, también lo detiene al terminar.
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { DEFAULT_ADMIN, createUser } from "./lib/users.mjs";
import { ensureDevServer, stopDevServer } from "./lib/dev-server.mjs";
import { seedDemo } from "./seed-demo.mjs";

function usage() {
    console.log(`Crea el admin de home-af y, opcionalmente, los datos demo.

Uso:
  npm run db:seed                 # local: admin + demos
  npm run db:seed:admin           # local: solo admin
  npm run db:seed:remote          # remoto: admin (+ demos si API_URL)

Opciones:
      --remote                 Usa la D1 remota
      --no-demo                No carga imágenes ni inmuebles demo
      --api-url <url>          API para los demos remotos (requiere --remote)
      --admin-user <usuario>   Usuario admin (default: admin)
      --admin-email <email>    Email del admin (default: admin@home-af.local)
      --admin-password <clave> Contraseña del admin (default: admin1234)
      --password-stdin         Lee la contraseña del admin de stdin
      --port <puerto>          Puerto del dev server local (default: 3000)
      --kill                   Reinicia el servidor local si el puerto está ocupado
  -h, --help                   Muestra esta ayuda

En local, los demos arrancan \`wrangler dev\` si hace falta y lo detienen al
terminar. En remoto, los demos solo se cargan si se pasa --api-url o API_URL.

Ejemplos:
  npm run db:seed
  read -rs ADMIN_PASSWORD
  printf %s "$ADMIN_PASSWORD" | npm run db:seed:remote -- --password-stdin
`);
}

async function readPasswordFromStdin() {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    return Buffer.concat(chunks).toString("utf8").replace(/\r?\n$/, "");
}

export async function seed({
    remote = false,
    noDemo = false,
    apiUrl = null,
    admin = DEFAULT_ADMIN,
    port = 3000,
    kill = false,
} = {}) {
    const scopeLabel = remote ? "remota" : "local";

    const result = createUser({ ...admin, remote, ifExists: "skip" });
    if (result.created) {
        if (remote && admin.password === DEFAULT_ADMIN.password) {
            console.warn(
                "Aviso: se creó el admin remoto con la contraseña por defecto. " +
                "Cambiala después o usá --password-stdin.",
            );
        }
        console.log(`✔ Admin creado en la D1 ${scopeLabel}.`);
        console.log(
            `  id: ${result.user.id}  username: ${result.user.username}  role: ${result.user.role}`,
        );
    } else {
        console.log(
            `• El admin ya existe en la D1 ${scopeLabel} ` +
            `(id ${result.user.id}, "${result.user.username}", role ${result.user.role}); ` +
            "no se modificó.",
        );
    }

    if (noDemo) return;

    if (remote) {
        const url = apiUrl ?? process.env.API_URL;
        if (!url) {
            console.log(
                "Solo admin: no se pasó --api-url/API_URL, así que no se cargaron los demos.",
            );
            return;
        }
        console.log(`→ Cargando demos contra ${url}…`);
        await seedDemo({
            apiUrl: url,
            adminUser: admin.username,
            adminPassword: admin.password,
        });
        return;
    }

    let server;
    try {
        console.log(`→ Asegurando el dev server local en :${port}…`);
        server = await ensureDevServer({ port, kill });
        if (!server.started) {
            console.log(`  Reutilizando el servidor que ya responde en :${port}.`);
        }
        await seedDemo({
            apiUrl: `http://127.0.0.1:${port}`,
            adminUser: admin.username,
            adminPassword: admin.password,
        });
    } finally {
        if (server) await stopDevServer(server);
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
                remote: { type: "boolean", default: false },
                "no-demo": { type: "boolean", default: false },
                "api-url": { type: "string" },
                "admin-user": { type: "string" },
                "admin-email": { type: "string" },
                "admin-password": { type: "string" },
                "password-stdin": { type: "boolean", default: false },
                port: { type: "string", default: "3000" },
                kill: { type: "boolean", default: false },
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

    if (values["admin-password"] !== undefined && values["password-stdin"]) {
        throw new Error("usa --admin-password o --password-stdin, no ambos.");
    }
    if (!values.remote && values["api-url"] !== undefined) {
        throw new Error(
            "--api-url solo aplica con --remote. Para una API ya existente usá db:seed:demo.",
        );
    }

    let password = values["admin-password"];
    if (values["password-stdin"]) {
        password = await readPasswordFromStdin();
    }
    if (password === undefined) password = DEFAULT_ADMIN.password;

    const port = Number(values.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(`puerto inválido "${values.port}".`);
    }

    await seed({
        remote: values.remote,
        noDemo: values["no-demo"],
        apiUrl: values["api-url"],
        admin: {
            username: values["admin-user"] ?? DEFAULT_ADMIN.username,
            email: values["admin-email"] ?? DEFAULT_ADMIN.email,
            password,
            role: "admin",
        },
        port,
        kill: values.kill,
    });
}

const isMain = process.argv[1] != null &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
    main().catch((error) => {
        console.error(`Error: ${error.message}`);
        process.exit(1);
    });
}
