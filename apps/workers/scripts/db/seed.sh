#!/usr/bin/env bash
#
# Carga los datos demo en la D1 local.
#
# A diferencia de reset.sh, no borra la base: solo ejecuta scripts/db/seed.mjs,
# que necesita la API. Por eso arranca `wrangler dev` en :3000 y lo detiene al
# terminar.
#
set -euo pipefail

KILL_SERVER=0
SILENT=0

usage() {
    cat <<'EOF'
Uso:
  ./scripts/db/seed.sh [--yes] [--silent] [--kill]

  --silent   Sin salida intermedia; solo confirma al terminar.
  --kill     Detiene un `wrangler dev` que esté ocupando el puerto 3000.
EOF
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        -s|--silent|--quiet) SILENT=1; shift ;;
        -k|--kill) KILL_SERVER=1; shift ;;
        -h|--help) usage; exit 0 ;;
        *) echo "Opción desconocida: $1" >&2; usage >&2; exit 2 ;;
    esac
done

WORKER_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REPO_ROOT="$(cd "$WORKER_DIR/../.." && pwd)"
LOG_FILE="$(mktemp "${TMPDIR:-/tmp}/home-af-seed.XXXXXX.log")"
SERVER_PID=""

log() {
    [[ $SILENT -eq 1 ]] || echo "$@"
}

port_busy() {
    local port=$1
    if command -v ss >/dev/null 2>&1; then
        ss -H -lnt "sport = :$port" 2>/dev/null | grep -q .
    elif command -v lsof >/dev/null 2>&1; then
        lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
    else
        return 1
    fi
}

stop_server() {
    if [[ -n "$SERVER_PID" ]]; then
        kill "$SERVER_PID" 2>/dev/null || true
        for _ in $(seq 1 20); do
            kill -0 "$SERVER_PID" 2>/dev/null || break
            sleep 0.25
        done
        if kill -0 "$SERVER_PID" 2>/dev/null; then
            kill -KILL "$SERVER_PID" 2>/dev/null || true
        fi
    fi
    # wrangler deja un workerd hijo que puede sobrevivir al SIGTERM.
    if port_busy 3000; then
        bash "$REPO_ROOT/tools/kill-port.sh" 3000 >/dev/null 2>&1 || true
    fi
    if [[ -n "$SERVER_PID" ]]; then
        wait "$SERVER_PID" 2>/dev/null || true
        SERVER_PID=""
    fi
}

cleanup() {
    local status=$?
    stop_server
    if [[ $status -ne 0 ]]; then
        echo "✖ El seed falló. Últimas líneas del log:" >&2
        tail -n 40 "$LOG_FILE" >&2 || true
        echo "  Log completo: $LOG_FILE" >&2
    else
        rm -f "$LOG_FILE"
    fi
    exit "$status"
}
trap cleanup EXIT

# El seed usa la API, así que necesitamos un servidor en :3000. Si ya hay uno,
# abortamos (o lo reiniciamos con --kill) para no detener un proceso ajeno.
if port_busy 3000; then
    if [[ $KILL_SERVER -eq 1 ]]; then
        log "→ Deteniendo el servidor en :3000…"
        bash "$REPO_ROOT/tools/kill-port.sh" 3000 >/dev/null 2>&1 || true
    else
        echo "El puerto 3000 está en uso (¿wrangler dev?)." >&2
        echo "Detén el servidor con Ctrl+C o vuelve a ejecutar con --kill." >&2
        exit 1
    fi
fi

cd "$WORKER_DIR"

log "→ Arrancando dev server…"
npx wrangler dev >>"$LOG_FILE" 2>&1 &
SERVER_PID=$!

ready=0
for _ in $(seq 1 90); do
    if ! kill -0 "$SERVER_PID" 2>/dev/null; then
        break
    fi
    # Cualquier respuesta HTTP (incluido el 401 de /me) indica que ya escucha.
    if curl -s --max-time 1 -o /dev/null "http://127.0.0.1:3000/api/v1/users/me"; then
        ready=1
        break
    fi
    sleep 1
done

if [[ $ready -ne 1 ]]; then
    echo "El dev server no arrancó." >&2
    exit 1
fi
log "→ Servidor listo en http://127.0.0.1:3000"



log "→ Cargando datos iniciales (db/seed.sql)…"
if [[ $SILENT -eq 1 ]]; then
    npx wrangler d1 execute DB --local --file=./db/seed.sql >>"$LOG_FILE" 2>&1
else
    npx wrangler d1 execute DB --local --file=./db/seed.sql 
fi

log "→ Cargando datos demo (seed.mjs)…"
if [[ $SILENT -eq 1 ]]; then
    API_URL=http://127.0.0.1:3000 node ./scripts/db/seed.mjs >>"$LOG_FILE" 2>&1
else
    API_URL=http://127.0.0.1:3000 node ./scripts/db/seed.mjs
fi

stop_server

log "→ Actualizando columnas de búsqueda…"
if [[ $SILENT -eq 1 ]]; then
    node ./scripts/db/backfill-norm.mjs >>"$LOG_FILE" 2>&1
else
    node ./scripts/db/backfill-norm.mjs
fi

if [[ $SILENT -eq 1 ]]; then
    echo "✔ Datos demo cargados."
else
    echo
    echo "✔ Datos demo cargados."
    echo "  Servidor detenido."
fi
