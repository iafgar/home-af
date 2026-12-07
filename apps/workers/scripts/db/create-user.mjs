#!/usr/bin/env node
//
// Crea un usuario directamente en la D1 local o remota.
//
//   npm run db:create-user -- --username maria --email maria@example.com --password 'claveSegura1'
//   npm run db:create-user:remote -- --username admin2 --email admin2@example.com --role admin --password 'claveSegura1'
//
// No pasa por la API: el registro público siempre crea role='user' y cambiar
// el rol exige una sesión de admin. Escribir en D1 permite crear el primer
// admin sin tener el Worker desplegado.
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { MIN_PASSWORD_LENGTH, createUser } from "./lib/users.mjs";

function usage() {
    console.log(`Crea un usuario en la D1 de home-af.

Uso:
  node scripts/db/create-user.mjs --username <usuario> --email <email> --password <contraseña> [opciones]
  node scripts/db/create-user.mjs --username <usuario> --email <email> --password-stdin [opciones]

Opciones:
  -u, --username <usuario>   Nombre de login (obligatorio)
  -e, --email <email>        Email (obligatorio)
  -p, --password <clave>     Contraseña (mínimo ${MIN_PASSWORD_LENGTH} caracteres)
      --password-stdin       Lee la contraseña de stdin (no queda en el historial)
  -r, --role <rol>           user (por defecto) o admin
      --if-exists <modo>     error (por defecto) o skip (no falla si ya existe)
      --remote               Escribe en la D1 remota (por defecto usa la local)
  -h, --help                 Muestra esta ayuda

Ejemplos:
  npm run db:create-user -- --username maria --email maria@example.com --password 'claveSegura1'
  npm run db:create-user -- --username maria --email maria@example.com --password-stdin
  npm run db:create-user:remote -- --username admin2 --email admin2@example.com --role admin --password 'claveSegura1'

Para el admin por defecto usá \`npm run db:seed:admin\`.
`);
}

function fail(message, code = 1) {
    console.error(`Error: ${message}`);
    process.exit(code);
}

async function readPasswordFromStdin() {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    return Buffer.concat(chunks).toString("utf8").replace(/\r?\n$/, "");
}

async function main() {
    let values;
    try {
        values = parseArgs({
            args: process.argv.slice(2),
            allowPositionals: false,
            strict: true,
            options: {
                username: { type: "string", short: "u" },
                email: { type: "string", short: "e" },
                password: { type: "string", short: "p" },
                "password-stdin": { type: "boolean", default: false },
                role: { type: "string", short: "r", default: "user" },
                "if-exists": { type: "string", default: "error" },
                remote: { type: "boolean", default: false },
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

    if (values.password !== undefined && values["password-stdin"]) {
        fail("usa --password o --password-stdin, no ambos.");
    }

    let password = values.password;
    if (values["password-stdin"]) {
        password = await readPasswordFromStdin();
    }
    if (password === undefined) {
        fail("falta la contraseña: usa --password <clave> o --password-stdin.");
    }

    let result;
    try {
        result = createUser({
            username: values.username,
            email: values.email,
            password,
            role: values.role,
            remote: values.remote,
            ifExists: values["if-exists"],
        });
    } catch (error) {
        fail(error.message);
    }

    const scopeLabel = values.remote ? "remota" : "local";

    if (result.created) {
        console.log(`✔ Usuario creado en la D1 ${scopeLabel}.`);
    } else {
        console.log(`• El usuario ya existe en la D1 ${scopeLabel}; no se modificó.`);
    }

    console.log(`  id:        ${result.user.id}`);
    console.log(`  username:  ${result.user.username}`);
    console.log(`  email:     ${result.user.email}`);
    console.log(`  role:      ${result.user.role}`);
}

const isMain = process.argv[1] != null &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
    main().catch((error) => {
        fail(error.message ?? String(error));
    });
}
