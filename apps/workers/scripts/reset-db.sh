#!/usr/bin/env bash
#
# Reset completo de la base D1 local de los workers.
#
# Borra .wrangler (D1 + R2 local), aplica todas las migraciones y corre el
# seed (admin + inmuebles de ejemplo + backfill de *_norm).
#
# Uso:
#   ./scripts/reset-db.sh            # pide confirmación
#   ./scripts/reset-db.sh --yes      # sin confirmación
#   ./scripts/reset-db.sh --kill     # detiene wrangler dev en :3000
#   ./scripts/reset-db.sh --yes --kill
#
# Para las imágenes demo (requieren el backend corriendo):
#   npm run dev
#   npm run db:seed:images
#
set -euo pipefail

ASSUME_YES=0
KILL_SERVER=0

usage() {
    sed -n '2,20p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        -y|--yes) ASSUME_YES=1; shift ;;
        -k|--kill) KILL_SERVER=1; shift ;;
        -h|--help) usage; exit 0 ;;
        *) echo "Opción desconocida: $1" >&2; usage >&2; exit 2 ;;
    esac
done

WORKER_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$WORKER_DIR/../.." && pwd)"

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

if port_busy 3000; then
    if [[ $KILL_SERVER -eq 1 ]]; then
        echo "→ Deteniendo el servidor en :3000…"
        bash "$REPO_ROOT/tools/kill-port.sh" 3000
    else
        echo "El puerto 3000 está en uso (¿wrangler dev?)." >&2
        echo "Detén el servidor con Ctrl+C o vuelve a ejecutar con --kill." >&2
        exit 1
    fi
fi

if [[ $ASSUME_YES -ne 1 ]]; then
    echo "Esto borrará TODA la base local:"
    echo "  $WORKER_DIR/.wrangler"
    read -r -p "¿Continuar? [y/N] " answer
    case "$answer" in
        y|Y|yes|YES) ;;
        *) echo "Cancelado."; exit 0 ;;
    esac
fi

cd "$WORKER_DIR"

echo "→ Borrando .wrangler (D1 + R2 local)…"
rm -rf "$WORKER_DIR/.wrangler"

echo "→ Aplicando migraciones…"
npx wrangler d1 migrations apply DB --local < /dev/null

echo "→ Cargando seed…"
npx wrangler d1 execute DB --local --file=./db/seed.sql -y
node scripts/backfill-norm.mjs

echo
echo "✔ Base local recreada."
echo "  Arranca con: npm run dev"
