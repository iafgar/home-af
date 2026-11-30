#!/usr/bin/env bash
# Smoke test del backend contra `wrangler dev` (http://localhost:3000).
#
# Uso:
#   npm run dev        # en otra terminal
#   npm run test:smoke
set -euo pipefail

BASE="http://localhost:3000/api/v1"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Secreto del endpoint interno de purga (wrangler.jsonc en dev).
PURGE_TOKEN="${PURGE_TOKEN:-dev-purge-secret-cambiar-en-produccion}"

# PNG de 1x1 (base64 — evita problemas de escapado de bytes con printf).
echo 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' | base64 -d > "$TMP/pixel.png"

ok=0
failed=0
check() { # check <desc> <esperado> <obtenido>
    if [ "$2" = "$3" ]; then
        ok=$((ok + 1)); echo "✔ $1"
    else
        failed=$((failed + 1)); echo "✘ $1 (esperado: '$2', obtenido: '$3')"
    fi
}

# Extrae un campo de un JSON leído por stdin (soporta rutas con punto):
#   echo "$json" | jpath user_id       |    jpath uploads.id
jpath() {
    node -e '
        let d = "";
        process.stdin.on("data", (c) => (d += c));
        process.stdin.on("end", () => {
            try {
                let v = JSON.parse(d);
                for (const k of process.argv[1].split(".")) v = v?.[k];
                console.log(v ?? "");
            } catch { console.log(""); }
        });
    ' "$1"
}

code() { # code <desc> <esperado> <json>
    check "$1" "$2" "$(echo "$3" | jpath success)"
}

# Ids de un listado de inmuebles:  echo "$json" | list_ids
list_ids() {
    node -e '
        let d = ""; process.stdin.on("data", (c) => (d += c));
        process.stdin.on("end", () => {
            try {
                const o = JSON.parse(d);
                console.log(o.inmuebles.map((i) => i.id).join(" "));
            } catch { console.log("error"); }
        });'
}

inlist() { # inlist "<ids>" <id> → incluido | ausente
    case " $1 " in
        *" $2 "*) echo "incluido" ;;
        *) echo "ausente" ;;
    esac
}

# Ids de un listado de uploads:  echo "$json" | upload_ids
upload_ids() {
    node -e '
        let d = ""; process.stdin.on("data", (c) => (d += c));
        process.stdin.on("end", () => {
            try {
                const o = JSON.parse(d);
                console.log(o.uploads.map((u) => u.id).join(" "));
            } catch { console.log("error"); }
        });'
}

# Ids de una sección de la papelera:  echo "$json" | trash_ids inmuebles
trash_ids() {
    node -e '
        let d = ""; process.stdin.on("data", (c) => (d += c));
        process.stdin.on("end", () => {
            try {
                const o = JSON.parse(d);
                console.log((o[process.argv[1]] ?? []).map((x) => x.id).join(" "));
            } catch { console.log("error"); }
        });' "$1"
}

# JSON de una casa mínima que usa <upload_id> como portada y carrusel.
# Si upload_id = 0, el inmueble no referencia ninguna imagen.
casa_json() { # casa_json <titulo> <upload_id>
    node -e '
        console.log(JSON.stringify({
            tipo: "casa", visibility: "public", contrato: "venta",
            publicacion: {
                portada: Number(process.argv[2]),
                titulo: process.argv[1],
                descripcion: "Inmueble de prueba del smoke test.",
                contacto: { nombre: "Smoke", email: "smoke@home-af.local" },
                carrusel: [{ imagen_id: Number(process.argv[2]) }],
            },
            area00: 10000, precio00: 1000000, estado: "Querétaro",
            municipio: "Querétaro", codigo_postal: "50000",
            asentamiento: "Centro", tipo_asentamiento: "Colonia",
            num_exterior: "1", metros_construidos00: 8000, num_areas: 1,
        }));' "$1" "$2"
}

echo "== users =="

# Cookie jar: los tokens viven en cookies HttpOnly, no en el body.
JAR="$TMP/cookies.txt"

# Registro (usuario único por corrida)
SUFJO="$RANDOM$RANDOM"
REG_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/users/register" \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"smoke_$SUFJO\",\"email\":\"smoke_$SUFJO@home-af.local\",\"password\":\"smoke1234\"}")
check "register responde 201" "201" "$REG_CODE"

# Login del admin (seed: admin / admin1234)
LOGIN_BODY=$(curl -s -c "$JAR" -X POST "$BASE/users/login" \
    -H "Content-Type: application/json" \
    -d '{"username":"admin","password":"admin1234"}')
code "login admin" "true" "$LOGIN_BODY"
check "login setea cookie session_token" "1" "$(grep -c 'session_token' "$JAR")"
check "login no devuelve el token en el body" "" "$(echo "$LOGIN_BODY" | jpath session_token)"

# GET /users/me sin cookie → 401
ME_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/users/me")
check "GET /users/me sin cookie → HTTP 401" "401" "$ME_CODE"

# GET /users/me con la cookie de sesión
ME_BODY=$(curl -s -b "$JAR" "$BASE/users/me")
code "GET /users/me con cookie" "true" "$ME_BODY"
check "me devuelve el usuario" "admin" "$(echo "$ME_BODY" | jpath user.username)"

# Credenciales incorrectas
BAD_LOGIN=$(curl -s -X POST "$BASE/users/login" \
    -H "Content-Type: application/json" \
    -d '{"username":"admin","password":"mala-password"}')
code "login con password incorrecto" "false" "$BAD_LOGIN"

echo "== sesiones / revocación =="

# Usuario recién registrado: sus sesiones son solo las de esta corrida.
SESSION_USER="smoke_$SUFJO"
JAR_A="$TMP/cookies_a.txt"
JAR_B="$TMP/cookies_b.txt"
JAR_C="$TMP/cookies_c.txt"

for jar in "$JAR_A" "$JAR_B" "$JAR_C"; do
    curl -s -c "$jar" -X POST "$BASE/users/login" \
        -H "Content-Type: application/json" \
        -d "{\"username\":\"$SESSION_USER\",\"password\":\"smoke1234\"}" > /dev/null
done

SESSIONS_A=$(curl -s -b "$JAR_A" "$BASE/users/me/sessions")
SESSION_COUNT=$(echo "$SESSIONS_A" | node -e '
    let d=""; process.stdin.on("data",c=>d+=c);
    process.stdin.on("end",()=>{ try { console.log(JSON.parse(d).sessions.length) } catch { console.log("") } });')
CURRENT_COUNT=$(echo "$SESSIONS_A" | node -e '
    let d=""; process.stdin.on("data",c=>d+=c);
    process.stdin.on("end",()=>{ try { console.log(JSON.parse(d).sessions.filter(s=>s.current).length) } catch { console.log("") } });')
# Id de la sesión B: la que B ve como `current`.
B_ID=$(curl -s -b "$JAR_B" "$BASE/users/me/sessions" | node -e '
    let d=""; process.stdin.on("data",c=>d+=c);
    process.stdin.on("end",()=>{ try { console.log(JSON.parse(d).sessions.find(s=>s.current)?.id ?? "") } catch { console.log("") } });')

check "tres sesiones activas" "3" "$SESSION_COUNT"
check "solo una sesión marcada como actual" "1" "$CURRENT_COUNT"
check "la lista de sesiones no expone el token" "" "$(echo "$SESSIONS_A" | jpath sessions.0.token)"

# Revocar la sesión B desde A: B debe quedar fuera de inmediato.
REVOKE_BODY=$(curl -s -b "$JAR_A" -X DELETE "$BASE/users/me/sessions/$B_ID")
code "revocar otra sesión" "true" "$REVOKE_BODY"
B_CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR_B" "$BASE/users/me")
check "sesión revocada responde 401 de inmediato" "401" "$B_CODE"

# logout-all cierra C pero conserva A.
LOGOUT_ALL_BODY=$(curl -s -b "$JAR_A" -X POST "$BASE/users/logout-all")
code "logout-all" "true" "$LOGOUT_ALL_BODY"
C_CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR_C" "$BASE/users/me")
A_CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR_A" "$BASE/users/me")
check "logout-all cierra las demás sesiones" "401" "$C_CODE"
check "logout-all conserva la sesión actual" "200" "$A_CODE"

curl -s -b "$JAR_A" -c "$JAR_A" -X POST "$BASE/users/logout" > /dev/null

echo "== uploads =="

UPLOAD_BODY=$(curl -s -X POST "$BASE/uploads/new" \
    -b "$JAR" \
    -F "file=@$TMP/pixel.png;type=image/png")
code "upload nuevo" "true" "$UPLOAD_BODY"
UPLOAD_ID=$(echo "$UPLOAD_BODY" | jpath uploads.id)
check "upload devuelve id" "set" "$([ -n "$UPLOAD_ID" ] && echo set)"

# GET del archivo (público, sin Authorization)
curl -s -o "$TMP/descargado.png" "$BASE/uploads/$UPLOAD_ID"
if cmp -s "$TMP/pixel.png" "$TMP/descargado.png"; then
    check "GET /uploads/:id devuelve el binario exacto" "igual" "igual"
else
    check "GET /uploads/:id devuelve el binario exacto" "igual" "distinto"
fi

LIST_BODY=$(curl -s "$BASE/uploads/list" -b "$JAR")
code "uploads/list" "true" "$LIST_BODY"

LIST_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/uploads/list")
check "uploads/list sin token → HTTP 401" "401" "$LIST_CODE"

echo "== inmuebles =="

# Casa publicada (texto con acentos y keywords con ñ para probar la
# normalización de la búsqueda)
CASA_JSON='{"tipo":"casa","visibility":"public","contrato":"venta","publicacion":{"portada":0,"titulo":"Casa smoke","descripcion":"Casa de prueba del smoke test con jardín.","contacto":{"nombre":"Smoke","email":"smoke@home-af.local"},"carrusel":[]},"area00":10000,"precio00":1000000,"estado":"Querétaro","municipio":"Querétaro","codigo_postal":"50000","asentamiento":"Downtown","tipo_asentamiento":"Colonia","num_exterior":"42","keywords":["baño completo","montaña"],"metros_construidos00":8000,"num_areas":2,"num_recamaras":2,"num_banos":1}'
NEW_BODY=$(curl -s -X POST "$BASE/inmuebles/new" \
    -b "$JAR" -H "Content-Type: application/json" \
    -d "$CASA_JSON")
code "POST /inmuebles/new (casa)" "true" "$NEW_BODY"
CASA_ID=$(echo "$NEW_BODY" | jpath id)

# Draft (no debe salir en el listado público)
PRIV_JSON='{"tipo":"terreno","visibility":"private","contrato":"renta","publicacion":{"portada":0,"titulo":"Terreno smoke","descripcion":"Terreno de prueba.","contacto":{"nombre":"Smoke","telefono":"555"},"carrusel":[]},"area00":5000,"precio00":50000,"estado":"Edo. Mex.","municipio":"Toluca","codigo_postal":"50000","asentamiento":"Downtown","tipo_asentamiento":"Colonia","num_exterior":"S/N","regimen_propiedad":"Privada","uso_suelo":"Habitacional","metros_frente00":1000,"metros_fondo00":2000}'
PRIV_BODY=$(curl -s -X POST "$BASE/inmuebles/new" \
    -b "$JAR" -H "Content-Type: application/json" \
    -d "$PRIV_JSON")
PRIV_ID=$(echo "$PRIV_BODY" | jpath id)

# Listado público: solo los publicados
LIST_INM=$(curl -s "$BASE/inmuebles/list")
code "GET /inmuebles/list (público)" "true" "$LIST_INM"
LIST_IDS=$(echo "$LIST_INM" | node -e '
    let d = ""; process.stdin.on("data", (c) => (d += c));
    process.stdin.on("end", () => {
        try {
            const o = JSON.parse(d);
            console.log(o.inmuebles.some((i) => i.id === Number(process.argv[1])) ? "incluido" : "ausente");
        } catch { console.log("error"); }
    });' "$CASA_ID")
check "list incluye la casa publicada" "incluido" "$LIST_IDS"
PRIV_IN_LIST=$(echo "$LIST_INM" | node -e '
    let d = ""; process.stdin.on("data", (c) => (d += c));
    process.stdin.on("end", () => {
        try {
            const o = JSON.parse(d);
            console.log(o.inmuebles.some((i) => i.id === Number(process.argv[1])) ? "incluido" : "ausente");
        } catch { console.log("error"); }
    });' "$PRIV_ID")
check "list NO incluye el inmueble privado" "ausente" "$PRIV_IN_LIST"

# Detalle: anónimo solo ve públicos; autenticado ve privados
GET_PRIV_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/inmuebles/$PRIV_ID")
check "GET privado anónimo → HTTP 404" "404" "$GET_PRIV_CODE"
GET_PRIV_AUTH=$(curl -s "$BASE/inmuebles/$PRIV_ID" -b "$JAR")
code "GET privado autenticado" "true" "$GET_PRIV_AUTH"

# Validación: casa sin metros_construidos00 debe fallar
INVALID_JSON='{"tipo":"casa","visibility":"private","contrato":"venta","publicacion":{"portada":0,"titulo":"x","descripcion":"x","contacto":{"nombre":"x"}},"area00":1,"precio00":1,"estado":"x","municipio":"x","codigo_postal":"x","asentamiento":"x","tipo_asentamiento":"x","num_exterior":"x","num_areas":1}'
INVALID_BODY=$(curl -s -X POST "$BASE/inmuebles/new" \
    -b "$JAR" -H "Content-Type: application/json" \
    -d "$INVALID_JSON")
code "POST inmueble inválido → success false" "false" "$INVALID_BODY"

# Update: cambiar precio
UPDATE_JSON=$(echo "$CASA_JSON" | node -e '
    let d = ""; process.stdin.on("data", (c) => (d += c));
    process.stdin.on("end", () => {
        const o = JSON.parse(d); o.precio00 = 999900;
        console.log(JSON.stringify(o));
    });')
UPDATE_BODY=$(curl -s -X PUT "$BASE/inmuebles/$CASA_ID" \
    -b "$JAR" -H "Content-Type: application/json" \
    -d "$UPDATE_JSON")
code "PUT /inmuebles/:id" "true" "$UPDATE_BODY"
GET_CASA=$(curl -s "$BASE/inmuebles/$CASA_ID")
NEW_PRICE=$(echo "$GET_CASA" | jpath inmueble.precio00)
check "el precio quedó actualizado" "999900" "$NEW_PRICE"

echo "== listados separados =="

# El listado público ya no depende de la sesión: con sesión válida sigue solo public
LIST_TOKEN=$(curl -s "$BASE/inmuebles/list" -b "$JAR")
code "list con sesión sigue funcionando" "true" "$LIST_TOKEN"
check "list con sesión NO incluye el privado (sin contaminación)" "ausente" "$(inlist "$(echo "$LIST_TOKEN" | list_ids)" "$PRIV_ID")"

# list/all: dashboard
ALL_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/inmuebles/list/all")
check "list/all sin token → HTTP 401" "401" "$ALL_CODE"
LIST_ALL=$(curl -s "$BASE/inmuebles/list/all" -b "$JAR")
code "list/all autenticado" "true" "$LIST_ALL"
check "list/all incluye el privado" "incluido" "$(inlist "$(echo "$LIST_ALL" | list_ids)" "$PRIV_ID")"

echo "== filtros del buscador =="

# La casa smoke tras el update tiene precio00=999900, tipo=casa, contrato=venta.
F_TIPO=$(curl -s "$BASE/inmuebles/list?tipo=casa")
check "filtro tipo=casa incluye la casa" "incluido" "$(inlist "$(echo "$F_TIPO" | list_ids)" "$CASA_ID")"
F_TERRENO=$(curl -s "$BASE/inmuebles/list?tipo=terreno")
check "filtro tipo=terreno NO incluye la casa" "ausente" "$(inlist "$(echo "$F_TERRENO" | list_ids)" "$CASA_ID")"

F_Q=$(curl -s "$BASE/inmuebles/list?q=smoke")
check "filtro q=smoke encuentra la casa" "incluido" "$(inlist "$(echo "$F_Q" | list_ids)" "$CASA_ID")"
F_Q2=$(curl -s "$BASE/inmuebles/list?q=cadena-que-no-existe-xyz")
check "filtro q=inexistente devuelve lista vacía" "" "$(echo "$F_Q2" | jpath inmuebles | node -e '
    let d = ""; process.stdin.on("data", (c) => (d += c));
    process.stdin.on("end", () => { try { console.log(JSON.parse(d).length === 0 ? "" : "no-vacio"); } catch { console.log("error"); } });')"

F_MIN=$(curl -s "$BASE/inmuebles/list?precio_min=999901")
check "filtro precio_min=999901 excluye la casa (999900)" "ausente" "$(inlist "$(echo "$F_MIN" | list_ids)" "$CASA_ID")"
F_MAX=$(curl -s "$BASE/inmuebles/list?precio_max=999899")
check "filtro precio_max=999899 excluye la casa" "ausente" "$(inlist "$(echo "$F_MAX" | list_ids)" "$CASA_ID")"
F_COMBO=$(curl -s "$BASE/inmuebles/list?tipo=casa&precio_min=999900&precio_max=999900")
check "filtro combinado tipo+precio incluye la casa" "incluido" "$(inlist "$(echo "$F_COMBO" | list_ids)" "$CASA_ID")"

F_BAD=$(curl -s "$BASE/inmuebles/list?precio_min=abc")
code "filtro inválido → success false" "false" "$F_BAD"
F_INV=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/inmuebles/list?precio_min=999999&precio_max=1")
check "rango de precio invertido → HTTP 400" "400" "$F_INV"

echo "== normalización (acentos / ñ / mayúsculas) =="

# La casa smoke tiene "jardín" (descripción), keywords "baño completo" y
# "montaña", estado "Querétaro". Todo se guarda ya normalizado en
# search_norm/estado_norm/municipio_norm.
F_SIN_ACENTO=$(curl -s "$BASE/inmuebles/list?q=jardin")
check "q=jardin (sin acento) encuentra 'jardín'" "incluido" "$(inlist "$(echo "$F_SIN_ACENTO" | list_ids)" "$CASA_ID")"
F_MAYUS=$(curl -s "$BASE/inmuebles/list?q=JARDIN")
check "q=JARDIN (mayúsculas y sin acento) encuentra 'jardín'" "incluido" "$(inlist "$(echo "$F_MAYUS" | list_ids)" "$CASA_ID")"
F_ENIE=$(curl -s "$BASE/inmuebles/list?q=bano")
check "q=bano (ñ→n) encuentra keyword 'baño completo'" "incluido" "$(inlist "$(echo "$F_ENIE" | list_ids)" "$CASA_ID")"
F_MONTANA=$(curl -s "$BASE/inmuebles/list?q=montana")
check "q=montana (ñ→n) encuentra keyword 'montaña'" "incluido" "$(inlist "$(echo "$F_MONTANA" | list_ids)" "$CASA_ID")"
F_KW_ONLY=$(curl -s "$BASE/inmuebles/list?q=completo")
check "q=completo (solo existe en keywords) encuentra la casa" "incluido" "$(inlist "$(echo "$F_KW_ONLY" | list_ids)" "$CASA_ID")"

F_ESTADO=$(curl -s "$BASE/inmuebles/list?estado=queretaro")
check "estado=queretaro (sin acento) encuentra 'Querétaro'" "incluido" "$(inlist "$(echo "$F_ESTADO" | list_ids)" "$CASA_ID")"
F_MUNI=$(curl -s "$BASE/inmuebles/list?municipio=QUERETARO")
check "municipio=QUERETARO (mayúsculas y sin acento)" "incluido" "$(inlist "$(echo "$F_MUNI" | list_ids)" "$CASA_ID")"

# Validación: más de 30 keywords → 400
F_KW_INV_BODY=$(node -e '
    const keywords = Array.from({ length: 31 }, (_, i) => `k${i}`);
    console.log(JSON.stringify({
        tipo: "otro", visibility: "private", contrato: "venta",
        publicacion: { portada: 0, titulo: "x", descripcion: "x", contacto: { nombre: "x" } },
        area00: 1, precio00: 1, estado: "x", municipio: "x",
        codigo_postal: "x", asentamiento: "x", tipo_asentamiento: "x", num_exterior: "x",
        keywords,
    }));')
F_KW_INV=$(curl -s -X POST "$BASE/inmuebles/new" \
    -b "$JAR" -H "Content-Type: application/json" \
    -d "$F_KW_INV_BODY")
code "POST con 31 keywords → success false" "false" "$F_KW_INV"

echo "== visibilidad (dashboard) =="

VIS_PRIV=$(curl -s -X PUT "$BASE/inmuebles/$CASA_ID/visibility" -b "$JAR" \
    -H "Content-Type: application/json" -d '{"visibility":"private"}')
code "PUT visibilidad → private" "true" "$VIS_PRIV"
PUBLIC_AFTER_PRIV=$(curl -s "$BASE/inmuebles/list")
check "inmueble privado ausente del listado público" "ausente" \
    "$(inlist "$(echo "$PUBLIC_AFTER_PRIV" | list_ids)" "$CASA_ID")"
ALL_AFTER_PRIV=$(curl -s "$BASE/inmuebles/list/all" -b "$JAR")
check "inmueble privado sigue en list/all" "incluido" \
    "$(inlist "$(echo "$ALL_AFTER_PRIV" | list_ids)" "$CASA_ID")"
VIS_PUB=$(curl -s -X PUT "$BASE/inmuebles/$CASA_ID/visibility" -b "$JAR" \
    -H "Content-Type: application/json" -d '{"visibility":"public"}')
code "PUT visibilidad → public" "true" "$VIS_PUB"
PUBLIC_AFTER_PUB=$(curl -s "$BASE/inmuebles/list")
check "inmueble público de nuevo en el listado" "incluido" \
    "$(inlist "$(echo "$PUBLIC_AFTER_PUB" | list_ids)" "$CASA_ID")"
VIS_BAD=$(curl -s -X PUT "$BASE/inmuebles/$CASA_ID/visibility" -b "$JAR" \
    -H "Content-Type: application/json" -d '{"visibility":"to_delete"}')
code "visibilidad to_delete rechazada" "false" "$VIS_BAD"

echo "== borrado de inmuebles e imágenes =="

# Imagen dedicada: al borrar el inmueble se marca to_delete.
DEL_UPLOAD_ID=$(curl -s -X POST "$BASE/uploads/new" -b "$JAR" \
    -F "file=@$TMP/pixel.png;type=image/png" | jpath uploads.id)
DEL_INMUEBLE_ID=$(curl -s -X POST "$BASE/inmuebles/new" -b "$JAR" \
    -H "Content-Type: application/json" \
    -d "$(casa_json 'Casa a borrar' "$DEL_UPLOAD_ID")" | jpath id)

BEFORE_DEL_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/uploads/$DEL_UPLOAD_ID")
check "imagen del inmueble disponible antes de borrar" "200" "$BEFORE_DEL_CODE"

DEL_BODY=$(curl -s -X DELETE "$BASE/inmuebles/$DEL_INMUEBLE_ID" -b "$JAR")
code "DELETE /inmuebles/:id" "true" "$DEL_BODY"
DEL_AGAIN_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X DELETE "$BASE/inmuebles/$DEL_INMUEBLE_ID" -b "$JAR")
check "DELETE repetido → HTTP 404" "404" "$DEL_AGAIN_CODE"
GET_DELETED_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/inmuebles/$DEL_INMUEBLE_ID" -b "$JAR")
check "inmueble borrado no se puede leer autenticado → HTTP 404" "404" "$GET_DELETED_CODE"

UPLOADS_AFTER_DEL=$(curl -s "$BASE/uploads/list" -b "$JAR")
check "upload del inmueble borrado ausente de la biblioteca" "ausente" \
    "$(inlist "$(echo "$UPLOADS_AFTER_DEL" | upload_ids)" "$DEL_UPLOAD_ID")"
AFTER_DEL_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/uploads/$DEL_UPLOAD_ID")
check "GET del upload marcado → HTTP 404" "404" "$AFTER_DEL_CODE"

# Papelera del dueño: inmueble + upload marcados, con la gracia restante.
TRASH_BODY=$(curl -s "$BASE/trash" -b "$JAR")
code "GET /trash (admin)" "true" "$TRASH_BODY"
check "papelera incluye el inmueble eliminado" "incluido" \
    "$(inlist "$(echo "$TRASH_BODY" | trash_ids inmuebles)" "$DEL_INMUEBLE_ID")"
check "papelera incluye el upload eliminado" "incluido" \
    "$(inlist "$(echo "$TRASH_BODY" | trash_ids uploads)" "$DEL_UPLOAD_ID")"

# Otro usuario: no ve ni puede restaurar/cambiar lo ajeno.
OTHER_JAR="$TMP/other-cookies.txt"
curl -s -c "$OTHER_JAR" -X POST "$BASE/users/login" \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"smoke_$SUFJO\",\"password\":\"smoke1234\"}" > /dev/null
OTHER_TRASH=$(curl -s "$BASE/trash" -b "$OTHER_JAR")
code "GET /trash (usuario normal)" "true" "$OTHER_TRASH"
check "usuario ajeno NO ve el inmueble en su papelera" "ausente" \
    "$(inlist "$(echo "$OTHER_TRASH" | trash_ids inmuebles)" "$DEL_INMUEBLE_ID")"
OTHER_RESTORE_CODE=$(curl -s -o /dev/null -w '%{http_code}' \
    -X POST "$BASE/trash/inmuebles/$DEL_INMUEBLE_ID/restore" -b "$OTHER_JAR")
check "usuario ajeno no puede restaurar → HTTP 403" "403" "$OTHER_RESTORE_CODE"
OTHER_VIS_CODE=$(curl -s -o /dev/null -w '%{http_code}' \
    -X PUT "$BASE/inmuebles/$CASA_ID/visibility" -b "$OTHER_JAR" \
    -H "Content-Type: application/json" -d '{"visibility":"private"}')
check "usuario ajeno no puede cambiar visibilidad → HTTP 403" "403" "$OTHER_VIS_CODE"

# Restaurar archivo: vuelve a estar disponible.
RESTORE_UPLOAD_BODY=$(curl -s -X POST "$BASE/trash/uploads/$DEL_UPLOAD_ID/restore" -b "$JAR")
code "restore de upload" "true" "$RESTORE_UPLOAD_BODY"
RESTORED_UPLOAD_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/uploads/$DEL_UPLOAD_ID")
check "upload restaurado disponible → HTTP 200" "200" "$RESTORED_UPLOAD_CODE"

# Restaurar inmueble: vuelve como privado y recupera sus imágenes.
RESTORE_INM_BODY=$(curl -s -X POST "$BASE/trash/inmuebles/$DEL_INMUEBLE_ID/restore" -b "$JAR")
code "restore de inmueble" "true" "$RESTORE_INM_BODY"
RESTORED_VIS=$(curl -s "$BASE/inmuebles/$DEL_INMUEBLE_ID" -b "$JAR" | jpath inmueble.visibility)
check "inmueble restaurado queda privado" "private" "$RESTORED_VIS"
RESTORED_PUBLIC_LIST=$(curl -s "$BASE/inmuebles/list")
check "inmueble restaurado no aparece en el listado público" "ausente" \
    "$(inlist "$(echo "$RESTORED_PUBLIC_LIST" | list_ids)" "$DEL_INMUEBLE_ID")"
TRASH_AFTER_RESTORE=$(curl -s "$BASE/trash" -b "$JAR")
check "inmueble restaurado ya no está en la papelera" "ausente" \
    "$(inlist "$(echo "$TRASH_AFTER_RESTORE" | trash_ids inmuebles)" "$DEL_INMUEBLE_ID")"

# Se vuelve a eliminar para que la purga final lo limpie.
curl -s -X DELETE "$BASE/inmuebles/$DEL_INMUEBLE_ID" -b "$JAR" > /dev/null

# Imagen compartida: solo se marca al borrar el último inmueble que la usa.
SHARED_UPLOAD_ID=$(curl -s -X POST "$BASE/uploads/new" -b "$JAR" \
    -F "file=@$TMP/pixel.png;type=image/png" | jpath uploads.id)
SHARED_A_ID=$(curl -s -X POST "$BASE/inmuebles/new" -b "$JAR" \
    -H "Content-Type: application/json" \
    -d "$(casa_json 'Casa compartida A' "$SHARED_UPLOAD_ID")" | jpath id)
SHARED_B_ID=$(curl -s -X POST "$BASE/inmuebles/new" -b "$JAR" \
    -H "Content-Type: application/json" \
    -d "$(casa_json 'Casa compartida B' "$SHARED_UPLOAD_ID")" | jpath id)

curl -s -X DELETE "$BASE/inmuebles/$SHARED_A_ID" -b "$JAR" > /dev/null
SHARED_ALIVE_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/uploads/$SHARED_UPLOAD_ID")
check "imagen compartida sigue viva tras borrar uno de sus inmuebles" "200" "$SHARED_ALIVE_CODE"

curl -s -X DELETE "$BASE/inmuebles/$SHARED_B_ID" -b "$JAR" > /dev/null
SHARED_MARKED_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/uploads/$SHARED_UPLOAD_ID")
check "imagen compartida se marca al borrar el último inmueble" "404" "$SHARED_MARKED_CODE"

# Edición: quitar una imagen del inmueble la marca como huérfana.
EDIT_UPLOAD_ID=$(curl -s -X POST "$BASE/uploads/new" -b "$JAR" \
    -F "file=@$TMP/pixel.png;type=image/png" | jpath uploads.id)
EDIT_INMUEBLE_ID=$(curl -s -X POST "$BASE/inmuebles/new" -b "$JAR" \
    -H "Content-Type: application/json" \
    -d "$(casa_json 'Casa editada' "$EDIT_UPLOAD_ID")" | jpath id)
EDIT_BODY=$(curl -s -X PUT "$BASE/inmuebles/$EDIT_INMUEBLE_ID" -b "$JAR" \
    -H "Content-Type: application/json" \
    -d "$(casa_json 'Casa editada' 0)")
code "PUT quitando la imagen del inmueble" "true" "$EDIT_BODY"
EDIT_UPLOAD_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/uploads/$EDIT_UPLOAD_ID")
check "imagen quitada al editar queda marcada → HTTP 404" "404" "$EDIT_UPLOAD_CODE"

# Papelera global del admin: el otro usuario crea y elimina un inmueble.
OTHER_INM_ID=$(curl -s -X POST "$BASE/inmuebles/new" -b "$OTHER_JAR" \
    -H "Content-Type: application/json" \
    -d "$(casa_json 'Casa de otro usuario' 0)" | jpath id)
curl -s -X DELETE "$BASE/inmuebles/$OTHER_INM_ID" -b "$OTHER_JAR" > /dev/null
OTHER_TRASH_OWN=$(curl -s "$BASE/trash" -b "$OTHER_JAR")
check "usuario ve su propio inmueble en la papelera" "incluido" \
    "$(inlist "$(echo "$OTHER_TRASH_OWN" | trash_ids inmuebles)" "$OTHER_INM_ID")"
ADMIN_TRASH_ALL=$(curl -s "$BASE/trash" -b "$JAR")
check "admin ve en la papelera el inmueble de otro usuario" "incluido" \
    "$(inlist "$(echo "$ADMIN_TRASH_ALL" | trash_ids inmuebles)" "$OTHER_INM_ID")"

echo "== endpoint interno de purga =="

PURGE_NO_TOKEN_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/internal/purge")
check "purge sin token → HTTP 401" "401" "$PURGE_NO_TOKEN_CODE"
PURGE_BAD_TOKEN_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/internal/purge" \
    -H "X-Purge-Token: token-incorrecto")
check "purge con token incorrecto → HTTP 401" "401" "$PURGE_BAD_TOKEN_CODE"

PURGE_BODY=$(curl -s -X POST "$BASE/internal/purge" \
    -H "X-Purge-Token: $PURGE_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"grace_seconds":0}')
code "purge con token y gracia 0" "true" "$PURGE_BODY"
PURGED_UPLOADS=$(echo "$PURGE_BODY" | jpath purged_uploads)
check "purge borró al menos una imagen" "ok" \
    "$([ "${PURGED_UPLOADS:-0}" -ge 1 ] && echo ok || echo no)"
PURGED_INMUEBLES=$(echo "$PURGE_BODY" | jpath purged_inmuebles)
check "purge borró al menos un inmueble" "ok" \
    "$([ "${PURGED_INMUEBLES:-0}" -ge 1 ] && echo ok || echo no)"

LIST_ALL_AFTER_PURGE=$(curl -s "$BASE/inmuebles/list/all" -b "$JAR")
code "list/all sigue respondiendo tras la purga" "true" "$LIST_ALL_AFTER_PURGE"
check "inmueble purgado ausente de list/all" "ausente" \
    "$(inlist "$(echo "$LIST_ALL_AFTER_PURGE" | list_ids)" "$DEL_INMUEBLE_ID")"

echo "== logout =="

LOGOUT_BODY=$(curl -s -b "$JAR" -c "$JAR" -X POST "$BASE/users/logout")
code "logout" "true" "$LOGOUT_BODY"
check "logout borra la cookie session_token" "0" "$(grep -c 'session_token' "$JAR")"

# Con la sesión cerrada, la cookie ya no sirve.
AFTER_LOGOUT_CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" "$BASE/users/me")
check "tras logout /users/me responde 401" "401" "$AFTER_LOGOUT_CODE"

echo
echo "Resultado: $ok correctas, $failed fallidas"
[ "$failed" -eq 0 ]
