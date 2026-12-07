#!/usr/bin/env node
// Datos demo: sube fotos de assets/real-state y crea/actualiza inmuebles
// públicos que las usan (portada + carrusel).
//
// Lo usa `seed.mjs` (que arranca el servidor si hace falta), pero también se
// puede ejecutar solo contra una API ya corriendo:
//
//   npm run db:seed:demo
//   API_URL=https://home-af-workers.<sub>.workers.dev \
//     ADMIN_USER=admin ADMIN_PASSWORD=... npm run db:seed:demo
//
// Es idempotente por título de inmueble y guarda un manifiesto de uploads por
// API en .wrangler/seed-images.<host>.json.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_ROOT = resolve(__dirname, "../..");
const REPO_ROOT = resolve(APP_ROOT, "../..");

let IMAGES_DIR = process.env.IMAGES_DIR ?? join(REPO_ROOT, "assets/real-state");
let API_URL = (process.env.API_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
let ADMIN_USER = process.env.ADMIN_USER ?? "admin";
let ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "admin1234";
let MANIFEST = "";

function normalizeApiUrl(apiUrl) {
    const value = String(apiUrl).trim();
    const withScheme = /^https?:\/\//i.test(value) ? value : `http://${value}`;
    return withScheme.replace(/\/$/, "");
}

// Un manifiesto por API: los IDs de upload son de una base concreta y no se
// pueden reutilizar entre local y remoto.
function manifestFor(apiUrl) {
    const host = new URL(apiUrl).host.replace(/[^a-z0-9.-]+/gi, "_");
    return join(APP_ROOT, ".wrangler", `seed-images.${host}.json`);
}

// Títulos de versiones anteriores de este script (mismo orden que DEMOS).
// Se usan solo para migrar esos registros en lugar de duplicarlos.
const LEGACY_TITLES = [
    // Primera versión (antes de curar fotos), versión anterior (Jalisco/Querétaro).
    ["Residencia moderna en Lomas de Chapultepec", "Residencia remodelada en Providencia"],
    ["Casa familiar en Jardines del Valle", "Residencia con alberca en Cumbres"],
    ["Casa con jardín en Santiago de Querétaro", "Casa familiar en Jardines del Valle"],
    ["Loft contemporáneo en Roma Norte", "Casa con patio en Jardines del Valle"],
    ["Casa remodelada en Providencia", "Terreno en zona de crecimiento"],
    ["Residencia con alberca en Cumbres", "Terreno con acceso a vialidad"],
    ["Casa de dos plantas en Del Valle", "Terreno con vista panorámica"],
    ["Casa luminosa en Chapalita", "Terreno campestre"],
    ["Residencia en San Andrés Cholula", "Terreno plano en zona residencial"],
    ["Casa con patio en Centro de Oaxaca", "Terreno con acceso pavimentado"],
];

// Los 10 inmuebles demo, del más reciente al más antiguo. `files` son fotos
// reales; los flyers de marketing se omiten. El script los crea/actualiza en
// orden inverso para que el primero quede arriba al ordenar por updated_at.
const DEMOS = [
    {
        titulo: "Residencia remodelada en Jalatlaco",
        descripcion: "Casa totalmente remodelada con diseño de interiores, terraza y cuarto de servicio. Zona residencial con amplia oferta gastronómica y cultural.",
        tipo: "casa", contrato: "venta", precio: 9_800_000, area: 300, construidos: 260,
        estado: "Oaxaca", municipio: "Oaxaca de Juárez", asentamiento: "Jalatlaco",
        tipo_asentamiento: "Colonia", cp: "68080", num_exterior: "1560",
        recamaras: 4, banos: 3, cocheras: 2, piscinas: 0, areas: 3,
        keywords: ["remodelada", "terraza", "cuarto de servicio", "jalatlaco"],
        files: ["home-2021-05-26-01.jpg", "home-2021-05-26-02.jpg", "home-2021-05-26-03.jpg", "home-2021-05-26-04.jpg", "home-2021-05-26-05.jpg"],
    },
    {
        titulo: "Residencia con alberca en San Felipe del Agua",
        descripcion: "Residencia familiar con alberca, área de asador y jardín amplio. Excelente privacidad y vistas abiertas al valle, cerca del centro de Oaxaca.",
        tipo: "casa", contrato: "venta", precio: 12_400_000, area: 450, construidos: 390,
        estado: "Oaxaca", municipio: "Oaxaca de Juárez", asentamiento: "San Felipe del Agua",
        tipo_asentamiento: "Colonia", cp: "68020", num_exterior: "2208",
        recamaras: 5, banos: 4, cocheras: 3, piscinas: 1, areas: 4,
        keywords: ["alberca", "asador", "jardín", "vista abierta"],
        files: ["home-2021-05-04-01.jpg", "home-2021-05-04-02.jpg", "home-2021-05-04-03.jpg", "home-2021-05-04-04.jpg", "home-2021-05-04-05.jpg"],
    },
    {
        titulo: "Casa familiar en San Sebastián Tutla",
        descripcion: "Casa de dos niveles con cocina integral, family room y jardín posterior. Ideal para familias que buscan espacio y tranquilidad sin alejarse de la ciudad.",
        tipo: "casa", contrato: "venta", precio: 7_900_000, area: 260, construidos: 230,
        estado: "Oaxaca", municipio: "San Sebastián Tutla", asentamiento: "San Sebastián Tutla",
        tipo_asentamiento: "Colonia", cp: "71246", num_exterior: "118",
        recamaras: 3, banos: 3, cocheras: 2, piscinas: 0, areas: 2,
        keywords: ["jardín", "cocina integral", "family room", "escuelas cerca"],
        files: ["home-2020-08-18-01.jpg", "home-2020-08-18-02.jpg", "home-2020-08-18-03.jpg"],
    },
    {
        titulo: "Casa con patio en Xochimilco",
        descripcion: "Casa cómoda con patio, estacionamiento y áreas sociales bien distribuidas. Renta ideal para familias que buscan una colonia consolidada.",
        tipo: "casa", contrato: "renta", precio: 38_000, area: 180, construidos: 160,
        estado: "Oaxaca", municipio: "Oaxaca de Juárez", asentamiento: "Xochimilco",
        tipo_asentamiento: "Colonia", cp: "68040", num_exterior: "204",
        recamaras: 3, banos: 2, cocheras: 1, piscinas: 0, areas: 2,
        keywords: ["patio", "renta", "cochera", "xochimilco"],
        files: ["home-2020-08-18-05.jpg", "home-2020-08-18-04.jpg"],
    },
    {
        titulo: "Terreno en zona de crecimiento en San Bartolo Coyotepec",
        descripcion: "Terreno plano con servicios en la calle y excelente ubicación dentro de una zona de crecimiento habitacional. Listo para desarrollar.",
        tipo: "terreno", contrato: "venta", precio: 1_800_000, area: 1200,
        estado: "Oaxaca", municipio: "San Bartolo Coyotepec", asentamiento: "San Bartolo Coyotepec",
        tipo_asentamiento: "Colonia", cp: "71256", num_exterior: "S/N",
        frente: 30, fondo: 40, regimen: "Privada", uso: "Habitacional",
        keywords: ["terreno plano", "servicios", "san bartolo coyotepec", "inversión"],
        files: ["home-2020-10-26-01.jpg", "home-2020-10-26-02.jpg", "home-2020-10-26-03.jpg"],
    },
    {
        titulo: "Terreno con acceso a vialidad en Puerto Escondido",
        descripcion: "Terreno con frente a vialidad principal, ideal para proyecto residencial o comercial. Cuenta con agua y luz a pie de lote.",
        tipo: "terreno", contrato: "venta", precio: 2_400_000, area: 1600,
        estado: "Oaxaca", municipio: "San Pedro Mixtepec", asentamiento: "Bacocho",
        tipo_asentamiento: "Colonia", cp: "71980", num_exterior: "S/N",
        frente: 32, fondo: 50, regimen: "Privada", uso: "Habitacional",
        keywords: ["vialidad", "agua", "luz", "terreno"],
        files: ["home-2020-10-26-04.jpg", "home-2020-10-26-05.jpg"],
    },
    {
        titulo: "Terreno con vista panorámica en San Pablo Etla",
        descripcion: "Terreno en zona alta con vista abierta al valle y áreas verdes. Perfecto para una casa de descanso o proyecto residencial.",
        tipo: "terreno", contrato: "venta", precio: 3_200_000, area: 2500,
        estado: "Oaxaca", municipio: "San Pablo Etla", asentamiento: "San Pablo Etla",
        tipo_asentamiento: "Colonia", cp: "68258", num_exterior: "S/N",
        frente: 40, fondo: 62, regimen: "Privada", uso: "Habitacional",
        keywords: ["vista panorámica", "san pablo etla", "áreas verdes"],
        files: ["home-2020-10-04-01.jpg", "home-2020-10-04-02.jpg", "home-2020-10-04-03.jpg"],
    },
    {
        titulo: "Terreno campestre en San Agustín Etla",
        descripcion: "Amplio terreno campestre rodeado de naturaleza, con acceso por camino de terracería y espacio para construir. Ideal para descanso o proyecto ecoturístico.",
        tipo: "terreno", contrato: "venta", precio: 2_900_000, area: 2200,
        estado: "Oaxaca", municipio: "San Agustín Etla", asentamiento: "San Agustín Etla",
        tipo_asentamiento: "Ejido", cp: "68247", num_exterior: "S/N",
        frente: 35, fondo: 63, regimen: "Ejidal", uso: "Habitacional",
        keywords: ["campestre", "naturaleza", "descanso", "terreno"],
        files: ["home-2020-10-04-04.jpg", "home-2020-10-04-05.jpg"],
    },
    {
        titulo: "Terreno plano en zona residencial de San Jacinto Amilpas",
        descripcion: "Terreno plano dentro de zona residencial consolidada, con acceso pavimentado y servicios disponibles. Excelente opción para construir tu casa.",
        tipo: "terreno", contrato: "venta", precio: 1_500_000, area: 800,
        estado: "Oaxaca", municipio: "San Jacinto Amilpas", asentamiento: "San Jacinto Amilpas",
        tipo_asentamiento: "Colonia", cp: "68285", num_exterior: "S/N",
        frente: 20, fondo: 40, regimen: "Privada", uso: "Habitacional",
        keywords: ["terreno plano", "zona residencial", "pavimentado"],
        files: ["home-2020-08-22-01.jpg", "home-2020-08-22-02.jpg"],
    },
    {
        titulo: "Terreno con acceso pavimentado en Tlacolula de Matamoros",
        descripcion: "Terreno con acceso pavimentado y cercano a comercios y escuelas. Listo para iniciar trámites de construcción.",
        tipo: "terreno", contrato: "venta", precio: 1_950_000, area: 1000,
        estado: "Oaxaca", municipio: "Tlacolula de Matamoros", asentamiento: "Centro",
        tipo_asentamiento: "Colonia", cp: "70400", num_exterior: "S/N",
        frente: 25, fondo: 40, regimen: "Privada", uso: "Habitacional",
        keywords: ["acceso pavimentado", "escuelas", "comercios", "terreno"],
        files: ["home-2020-08-22-03.jpg"],
    },
];

// Caption que acompaña a cada foto dentro del carrusel. Se indexa por nombre
// de archivo porque la primera imagen de `files` se usa como portada y no
// aparece en la galería. Algunas fotos se comparten entre demos, pero siempre
// muestran el mismo espacio.
const IMAGE_CAPTIONS = {
    // Residencia remodelada en Jalatlaco
    "home-2021-05-26-01.jpg": "Fachada y cochera de la residencia",
    "home-2021-05-26-02.jpg": "Sala luminosa con ventanales",
    "home-2021-05-26-03.jpg": "Recámara principal",
    "home-2021-05-26-04.jpg": "Cocina integral",
    "home-2021-05-26-05.jpg": "Patio y estacionamiento",

    // Residencia con alberca en San Felipe del Agua
    "home-2021-05-04-01.jpg": "Fachada y acceso principal",
    "home-2021-05-04-02.jpg": "Sala y comedor con ventanal",
    "home-2021-05-04-03.jpg": "Patio de acceso y estacionamiento",
    "home-2021-05-04-04.jpg": "Estancia y paso a la cocina",
    "home-2021-05-04-05.jpg": "Recámara principal",

    // Casa familiar en San Sebastián Tutla / Casa con patio en Xochimilco
    "home-2020-08-18-01.jpg": "Fachada de la casa",
    "home-2020-08-18-02.jpg": "Acceso peatonal y fachada",
    "home-2020-08-18-03.jpg": "Vista frontal de la propiedad",
    "home-2020-08-18-04.jpg": "Patio techado de la casa",
    "home-2020-08-18-05.jpg": "Jardín con palmera",

    // Terrenos en San Bartolo Coyotepec / Puerto Escondido
    "home-2020-10-26-01.jpg": "Frente del terreno hacia la calle",
    "home-2020-10-26-02.jpg": "Acceso al terreno desde la vialidad",
    "home-2020-10-26-03.jpg": "Vista del terreno y sus colindancias",
    "home-2020-10-26-04.jpg": "Camino de acceso al terreno",
    "home-2020-10-26-05.jpg": "Calle de acceso y entorno",

    // Terrenos en San Pablo Etla / San Agustín Etla
    "home-2020-10-04-01.jpg": "Área verde con espejo de agua",
    "home-2020-10-04-02.jpg": "Espejo de agua rodeado de vegetación",
    "home-2020-10-04-03.jpg": "Terreno en ladera con vista abierta",
    "home-2020-10-04-04.jpg": "Vista panorámica desde la parte alta",
    "home-2020-10-04-05.jpg": "Vista abierta al valle",

    // Terrenos en San Jacinto Amilpas / Tlacolula de Matamoros
    "home-2020-08-22-01.jpg": "Acceso y entorno del terreno",
    "home-2020-08-22-02.jpg": "Vista del terreno desde la calle",
    "home-2020-08-22-03.jpg": "Terreno plano con vegetación",
};

const CONTACTO = {
    nombre: "Home Asesores",
    email: "contacto@home-af.local",
    telefono: "555-123-4567",
};

// ── utilidades HTTP ───────────────────────────────────────────────────────
const cookieJar = new Map();

function cookieHeader() {
    return [...cookieJar].map(([name, value]) => `${name}=${value}`).join("; ");
}

function storeCookies(response) {
    const setCookies = response.headers.getSetCookie?.() ?? [];
    for (const header of setCookies) {
        const [pair] = header.split(";");
        const separator = pair.indexOf("=");
        if (separator === -1) continue;
        cookieJar.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
}

async function api(path, options = {}) {
    const headers = { ...(options.headers ?? {}) };
    const cookies = cookieHeader();
    if (cookies) headers.cookie = cookies;

    const response = await fetch(`${API_URL}${path}`, { ...options, headers });
    storeCookies(response);

    const data = await response.json().catch(() => null);
    if (!response.ok || data == null || data.success === false) {
        const message = data?.message ?? `HTTP ${response.status}`;
        throw new Error(`${options.method ?? "GET"} ${path}: ${message}`);
    }
    return data;
}

// ── imágenes y manifiesto ────────────────────────────────────────────────
function readManifest() {
    try {
        return JSON.parse(readFileSync(MANIFEST, "utf8"));
    } catch {
        return {};
    }
}

function writeManifest(manifest) {
    mkdirSync(dirname(MANIFEST), { recursive: true });
    writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2), "utf8");
}

async function uploadExists(id) {
    const response = await fetch(`${API_URL}/api/v1/uploads/${id}`);
    return response.ok;
}

async function ensureUpload(filePath, manifest) {
    const name = basename(filePath);
    const cached = manifest[name];
    if (cached != null && await uploadExists(cached)) {
        return cached;
    }

    const buffer = readFileSync(filePath);
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(buffer)], { type: "image/jpeg" }), name);

    const data = await api("/api/v1/uploads/new", { method: "POST", body: form });
    manifest[name] = data.uploads.id;
    writeManifest(manifest);
    console.log(`  subida ${name} → upload ${data.uploads.id}`);
    return data.uploads.id;
}

// ── payload del inmueble ─────────────────────────────────────────────────
function buildInmueble(demo, imageIds) {
    const [portada, ...carrusel] = imageIds;
    const base = {
        visibility: "public",
        tipo: demo.tipo,
        contrato: demo.contrato,
        publicacion: {
            portada,
            titulo: demo.titulo,
            descripcion: demo.descripcion,
            contacto: CONTACTO,
            carrusel: carrusel.map((imagen_id, index) => ({
                imagen_id,
                caption: IMAGE_CAPTIONS[demo.files[index + 1]] ?? "",
            })),
        },
        area00: Math.round(demo.area * 100),
        precio00: Math.round(demo.precio * 100),
        estado: demo.estado,
        municipio: demo.municipio,
        codigo_postal: demo.cp,
        asentamiento: demo.asentamiento,
        tipo_asentamiento: demo.tipo_asentamiento,
        num_exterior: demo.num_exterior,
        keywords: demo.keywords,
    };

    if (demo.tipo === "casa") {
        return {
            ...base,
            metros_construidos00: Math.round(demo.construidos * 100),
            num_areas: demo.areas,
            num_recamaras: demo.recamaras,
            num_banos: demo.banos,
            num_cocheras: demo.cocheras,
            num_piscinas: demo.piscinas,
        };
    }

    return {
        ...base,
        regimen_propiedad: demo.regimen,
        uso_suelo: demo.uso,
        metros_frente00: Math.round(demo.frente * 100),
        metros_fondo00: Math.round(demo.fondo * 100),
    };
}

// ── flujo principal ──────────────────────────────────────────────────────
async function run() {
    console.log(`API: ${API_URL}`);
    console.log(`Imágenes: ${IMAGES_DIR}`);

    try {
        statSync(IMAGES_DIR);
    } catch {
        throw new Error(`No existe el directorio de imágenes: ${IMAGES_DIR}`);
    }

    console.log(`Iniciando sesión como ${ADMIN_USER}…`);
    await api("/api/v1/users/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASSWORD }),
    });

    const images = new Set(DEMOS.flatMap((demo) => demo.files));
    const missing = [...images].filter((name) => !readdirSync(IMAGES_DIR).includes(name));
    if (missing.length > 0) {
        throw new Error(`Faltan imágenes en ${IMAGES_DIR}: ${missing.join(", ")}`);
    }

    const carouselFiles = new Set(DEMOS.flatMap((demo) => demo.files.slice(1)));
    const missingCaptions = [...carouselFiles].filter((name) => IMAGE_CAPTIONS[name] == null);
    if (missingCaptions.length > 0) {
        throw new Error(`Faltan captions en IMAGE_CAPTIONS: ${missingCaptions.join(", ")}`);
    }

    console.log(`Verificando ${images.size} imágenes…`);
    const manifest = readManifest();
    for (const name of images) {
        await ensureUpload(join(IMAGES_DIR, name), manifest);
    }

    const existing = await api("/api/v1/inmuebles/list/all");
    const existingByTitle = new Map(
        existing.inmuebles.map((item) => [item.publicacion.titulo, item.id]),
    );

    // Resuelve qué registro existente corresponde a cada demo:
    //   1) mismo título nuevo, 2) título legacy en la misma posición,
    //   3) cualquier registro legacy que haya quedado libre.
    const claimed = new Set();
    const targets = DEMOS.map((demo, index) => {
        const byNewTitle = existingByTitle.get(demo.titulo);
        if (byNewTitle != null && !claimed.has(byNewTitle)) {
            claimed.add(byNewTitle);
            return byNewTitle;
        }
        for (const legacyTitle of LEGACY_TITLES[index]) {
            const byLegacyTitle = existingByTitle.get(legacyTitle);
            if (byLegacyTitle != null && !claimed.has(byLegacyTitle)) {
                claimed.add(byLegacyTitle);
                return byLegacyTitle;
            }
        }
        return null;
    });

    const legacyTitleSet = new Set(LEGACY_TITLES.flat());
    const unmatchedLegacy = [...existingByTitle.entries()]
        .filter(([title, id]) => legacyTitleSet.has(title) && !claimed.has(id))
        .map(([, id]) => id);

    for (let index = 0; index < targets.length; index += 1) {
        if (targets[index] == null && unmatchedLegacy.length > 0) {
            targets[index] = unmatchedLegacy.shift();
        }
    }

    // De más antiguo a más reciente: así el índice 0 queda primero por
    // updated_at (y por id como desempate).
    let created = 0;
    let updated = 0;
    for (let index = DEMOS.length - 1; index >= 0; index -= 1) {
        const demo = DEMOS[index];
        const imageIds = demo.files.map((name) => manifest[name]);
        const payload = buildInmueble(demo, imageIds);
        const targetId = targets[index];

        if (targetId != null) {
            await api(`/api/v1/inmuebles/${targetId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            updated += 1;
            console.log(`  actualizado: ${demo.titulo}`);
            continue;
        }

        await api("/api/v1/inmuebles/new", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        created += 1;
        console.log(`  creado: ${demo.titulo}`);
    }

    console.log(`Listo. Creados: ${created}. Actualizados: ${updated}.`);
    console.log(`Manifiesto de imágenes: ${MANIFEST}`);
}

export async function seedDemo({
    apiUrl = API_URL,
    adminUser = ADMIN_USER,
    adminPassword = ADMIN_PASSWORD,
    imagesDir = IMAGES_DIR,
    manifest = null,
} = {}) {
    API_URL = normalizeApiUrl(apiUrl);
    ADMIN_USER = adminUser;
    ADMIN_PASSWORD = adminPassword;
    IMAGES_DIR = imagesDir;
    MANIFEST = manifest ?? manifestFor(API_URL);
    await run();
}

function usage() {
    console.log(`Carga las imágenes y los inmuebles de demostración.

Requiere una API de home-af ya corriendo (local o desplegada).

Uso:
  npm run db:seed:demo [opciones]

Opciones:
      --api-url <url>          API a sembrar (default: API_URL o http://127.0.0.1:3000)
      --admin-user <usuario>   Usuario con rol admin (default: ADMIN_USER o "admin")
      --admin-password <clave> Contraseña del admin (default: ADMIN_PASSWORD o "admin1234")
      --images-dir <ruta>      Directorio de fotos (default: assets/real-state)
  -h, --help                   Muestra esta ayuda

Variables de entorno equivalentes: API_URL, ADMIN_USER, ADMIN_PASSWORD e
IMAGES_DIR. Los flags tienen prioridad sobre el entorno.

Ejemplos:
  npm run dev:api
  npm run db:seed:demo

  API_URL=https://home-af-workers.<subdominio>.workers.dev \\
    ADMIN_USER=admin ADMIN_PASSWORD='...' npm run db:seed:demo
`);
}

async function main() {
    let values;
    try {
        values = parseArgs({
            args: process.argv.slice(2),
            allowPositionals: false,
            strict: true,
            options: {
                "api-url": { type: "string" },
                "admin-user": { type: "string" },
                "admin-password": { type: "string" },
                "images-dir": { type: "string" },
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

    await seedDemo({
        apiUrl: values["api-url"],
        adminUser: values["admin-user"],
        adminPassword: values["admin-password"],
        imagesDir: values["images-dir"],
    });
}

const isMain = process.argv[1] != null &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
    main().catch((error) => {
        console.error(`\nError: ${error.message}`);
        console.error(
            `¿Está corriendo el backend en ${API_URL}? ` +
            "Arrancalo con `npm run dev:api` o pasá --api-url.",
        );
        process.exit(1);
    });
}
