#!/usr/bin/env bash
# Smoke test del backend contra `wrangler dev` (http://localhost:3000).
#
# Uso:
#   npm run dev        # en otra terminal
#   npm run smoke
set -euo pipefail

BASE="http://localhost:3000/api/v1"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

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
#   echo "$json" | jpath access_token     |    jpath uploads.id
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

echo "== users =="

# Registro (usuario único por corrida)
SUFJO="$RANDOM$RANDOM"
REG_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/users/register" \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"smoke_$SUFJO\",\"email\":\"smoke_$SUFJO@home-af.local\",\"password\":\"smoke1234\"}")
check "register responde 201" "201" "$REG_CODE"

# Login del admin (seed: admin / admin1234)
LOGIN_BODY=$(curl -s -X POST "$BASE/users/login" \
    -H "Content-Type: application/json" \
    -d '{"username":"admin","password":"admin1234"}')
code "login admin" "true" "$LOGIN_BODY"
ACCESS=$(echo "$LOGIN_BODY" | jpath access_token)
REFRESH=$(echo "$LOGIN_BODY" | jpath refresh_token)
check "login devuelve access_token" "set" "$([ -n "$ACCESS" ] && echo set)"
check "login devuelve refresh_token" "set" "$([ -n "$REFRESH" ] && echo set)"

# Ping sin token → 401
PING_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/users/ping")
check "ping sin token → HTTP 401" "401" "$PING_CODE"

# Ping con token válido
PING_BODY=$(curl -s -X POST "$BASE/users/ping" -H "Authorization: Bearer $ACCESS")
code "ping con token" "true" "$PING_BODY"

# Credenciales incorrectas
BAD_LOGIN=$(curl -s -X POST "$BASE/users/login" \
    -H "Content-Type: application/json" \
    -d '{"username":"admin","password":"mala-password"}')
code "login con password incorrecto" "false" "$BAD_LOGIN"

echo "== refresh / rotación =="

REFRESH_BODY=$(curl -s -X POST "$BASE/users/refresh" \
    -H "Content-Type: application/json" \
    -d "{\"refresh_token\":\"$REFRESH\"}")
code "refresh válido" "true" "$REFRESH_BODY"
NEW_ACCESS=$(echo "$REFRESH_BODY" | jpath access_token)
NEW_REFRESH=$(echo "$REFRESH_BODY" | jpath refresh_token)

# El token rotado ya no debe servir otra vez
REUSE_BODY=$(curl -s -X POST "$BASE/users/refresh" \
    -H "Content-Type: application/json" \
    -d "{\"refresh_token\":\"$REFRESH\"}")
code "refresh token viejo queda invalidado" "false" "$REUSE_BODY"

ACCESS="$NEW_ACCESS"; REFRESH="$NEW_REFRESH"

echo "== uploads =="

UPLOAD_BODY=$(curl -s -X POST "$BASE/uploads/new" \
    -H "Authorization: Bearer $ACCESS" \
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

LIST_BODY=$(curl -s "$BASE/uploads/list" -H "Authorization: Bearer $ACCESS")
code "uploads/list" "true" "$LIST_BODY"

LIST_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/uploads/list")
check "uploads/list sin token → HTTP 401" "401" "$LIST_CODE"

echo "== inmuebles =="

# Casa publicada
CASA_JSON='{"tipo":"casa","status":"public","contrato":"venta","publicacion":{"portada":0,"titulo":"Casa smoke","descripcion":"Casa de prueba del smoke test.","contacto":{"nombre":"Smoke","email":"smoke@home-af.local"},"carrusel":[]},"area00":10000,"precio00":1000000,"estado":"Edo. Mex.","municipio":"Toluca","codigo_postal":"50000","asentamiento":"Downtown","tipo_asentamiento":"Colonia","num_exterior":"42","metros_construidos00":8000,"num_areas":2,"num_recamaras":2,"num_banos":1}'
NEW_BODY=$(curl -s -X POST "$BASE/inmuebles/new" \
    -H "Authorization: Bearer $ACCESS" -H "Content-Type: application/json" \
    -d "$CASA_JSON")
code "POST /inmuebles/new (casa)" "true" "$NEW_BODY"
CASA_ID=$(echo "$NEW_BODY" | jpath id)

# Draft (no debe salir en el listado público)
DRAFT_JSON='{"tipo":"terreno","status":"draft","contrato":"renta","publicacion":{"portada":0,"titulo":"Terreno smoke","descripcion":"Terreno de prueba.","contacto":{"nombre":"Smoke","telefono":"555"},"carrusel":[]},"area00":5000,"precio00":50000,"estado":"Edo. Mex.","municipio":"Toluca","codigo_postal":"50000","asentamiento":"Downtown","tipo_asentamiento":"Colonia","num_exterior":"S/N","regimen_propiedad":"Privada","uso_suelo":"Habitacional","metros_frente00":1000,"metros_fondo00":2000}'
DRAFT_BODY=$(curl -s -X POST "$BASE/inmuebles/new" \
    -H "Authorization: Bearer $ACCESS" -H "Content-Type: application/json" \
    -d "$DRAFT_JSON")
DRAFT_ID=$(echo "$DRAFT_BODY" | jpath id)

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
DRAFT_IN_LIST=$(echo "$LIST_INM" | node -e '
    let d = ""; process.stdin.on("data", (c) => (d += c));
    process.stdin.on("end", () => {
        try {
            const o = JSON.parse(d);
            console.log(o.inmuebles.some((i) => i.id === Number(process.argv[1])) ? "incluido" : "ausente");
        } catch { console.log("error"); }
    });' "$DRAFT_ID")
check "list NO incluye el draft" "ausente" "$DRAFT_IN_LIST"

# Detalle: anónimo solo ve públicos; autenticado ve drafts
GET_DRAFT_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/inmuebles/$DRAFT_ID")
check "GET draft anónimo → HTTP 404" "404" "$GET_DRAFT_CODE"
GET_DRAFT_AUTH=$(curl -s "$BASE/inmuebles/$DRAFT_ID" -H "Authorization: Bearer $ACCESS")
code "GET draft autenticado" "true" "$GET_DRAFT_AUTH"

# Validación: casa sin metros_construidos00 debe fallar
INVALID_JSON='{"tipo":"casa","status":"draft","contrato":"venta","publicacion":{"portada":0,"titulo":"x","descripcion":"x","contacto":{"nombre":"x"}},"area00":1,"precio00":1,"estado":"x","municipio":"x","codigo_postal":"x","asentamiento":"x","tipo_asentamiento":"x","num_exterior":"x","num_areas":1}'
INVALID_BODY=$(curl -s -X POST "$BASE/inmuebles/new" \
    -H "Authorization: Bearer $ACCESS" -H "Content-Type: application/json" \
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
    -H "Authorization: Bearer $ACCESS" -H "Content-Type: application/json" \
    -d "$UPDATE_JSON")
code "PUT /inmuebles/:id" "true" "$UPDATE_BODY"
GET_CASA=$(curl -s "$BASE/inmuebles/$CASA_ID")
NEW_PRICE=$(echo "$GET_CASA" | jpath inmueble.precio00)
check "el precio quedó actualizado" "999900" "$NEW_PRICE"

echo "== listados separados =="

# El listado público ya no depende de la sesión: con Bearer válido sigue solo public
LIST_TOKEN=$(curl -s "$BASE/inmuebles/list" -H "Authorization: Bearer $ACCESS")
code "list con Bearer sigue funcionando" "true" "$LIST_TOKEN"
check "list con Bearer NO incluye el draft (sin contaminación)" "ausente" "$(inlist "$(echo "$LIST_TOKEN" | list_ids)" "$DRAFT_ID")"

# list/all: dashboard
ALL_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/inmuebles/list/all")
check "list/all sin token → HTTP 401" "401" "$ALL_CODE"
LIST_ALL=$(curl -s "$BASE/inmuebles/list/all" -H "Authorization: Bearer $ACCESS")
code "list/all autenticado" "true" "$LIST_ALL"
check "list/all incluye el draft" "incluido" "$(inlist "$(echo "$LIST_ALL" | list_ids)" "$DRAFT_ID")"

echo "== filtros del buscador =="

# La casa smoke tras el update tiene precio00=999900, tipo=casa, contrato=venta.
F_TIPO=$(curl -s "$BASE/inmuebles/list?tipo=casa")
check "filtro tipo=casa incluye la casa" "incluido" "$(inlist "$(echo "$F_TIPO" | list_ids)" "$CASA_ID")"
F_TERRENO=$(curl -s "$BASE/inmuebles/list?tipo=terreno")
check "filtro tipo=terreno NO incluye la casa" "ausente" "$(inlist "$(echo "$F_TERRENO" | list_ids)" "$CASA_ID")"

F_Q=$(curl -s "$BASE/inmuebles/list?q=smoke")
check "filtro q=smoke encuentra la casa (json_extract)" "incluido" "$(inlist "$(echo "$F_Q" | list_ids)" "$CASA_ID")"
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

echo "== logout =="

LOGOUT_BODY=$(curl -s -X POST "$BASE/users/logout" \
    -H "Authorization: Bearer $ACCESS" -H "Content-Type: application/json" \
    -d "{\"refresh_token\":\"$REFRESH\"}")
code "logout" "true" "$LOGOUT_BODY"

# El refresh token invalidado por logout ya no debe servir
AFTER_LOGOUT=$(curl -s -X POST "$BASE/users/refresh" \
    -H "Content-Type: application/json" \
    -d "{\"refresh_token\":\"$REFRESH\"}")
code "refresh tras logout falla" "false" "$AFTER_LOGOUT"

echo
echo "Resultado: $ok correctas, $failed fallidas"
[ "$failed" -eq 0 ]
