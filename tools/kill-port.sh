#!/usr/bin/env bash
#
# Termina el proceso que está escuchando en un puerto TCP.
#
# Uso:
#   ./tools/kill-port.sh <puerto>
#   ./tools/kill-port.sh --force <puerto>

set -euo pipefail

usage() {
  cat <<EOF
Uso: $(basename "$0") [opciones] <puerto>

Termina el proceso que está escuchando en el puerto TCP indicado.
Primero envía SIGTERM y, si el proceso sigue vivo tras 5 segundos,
envía SIGKILL.

Opciones:
  -f, --force   Enviar SIGKILL directamente, sin esperar.
  -h, --help    Mostrar esta ayuda.

Ejemplos:
  $(basename "$0") 3000
  $(basename "$0") --force 5173
EOF
}

# Devuelve los PID que escuchan en el puerto, uno por línea.
find_pids() {
  local port=$1 pids=""

  if command -v lsof >/dev/null 2>&1; then
    pids=$(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)
  fi

  if [[ -z "$pids" ]] && command -v ss >/dev/null 2>&1; then
    pids=$(ss -H -lntp "sport = :$port" 2>/dev/null \
      | grep -o 'pid=[0-9]*' \
      | cut -d= -f2 || true)
  fi

  if [[ -z "$pids" ]] && command -v fuser >/dev/null 2>&1; then
    pids=$(fuser -n tcp "$port" 2>/dev/null || true)
  fi

  # Normaliza: separa por espacios/saltos, descarta lo que no sea numérico
  # y elimina duplicados.
  printf '%s\n' $pids | grep -E '^[0-9]+$' | sort -un || true
}

main() {
  local force=0 port

  while [[ $# -gt 0 ]]; do
    case "$1" in
      -f|--force)
        force=1
        shift
        ;;
      -h|--help)
        usage
        exit 0
        ;;
      --)
        shift
        break
        ;;
      -*)
        echo "Opción desconocida: $1" >&2
        usage >&2
        exit 2
        ;;
      *)
        break
        ;;
    esac
  done

  if [[ $# -ne 1 ]]; then
    usage >&2
    exit 2
  fi

  port=$1
  if ! [[ "$port" =~ ^[0-9]+$ ]] || (( 10#$port < 1 || 10#$port > 65535 )); then
    echo "Puerto inválido: $port (debe ser un número entre 1 y 65535)" >&2
    exit 2
  fi
  # Fuerza base 10 para evitar problemas con ceros a la izquierda.
  port=$((10#$port))

  local pids=()
  mapfile -t pids < <(find_pids "$port")

  if (( ${#pids[@]} == 0 )); then
    echo "No hay ningún proceso escuchando en el puerto $port."
    exit 0
  fi

  local pid target=()
  for pid in "${pids[@]}"; do
    # Nunca intentar matar al propio script.
    if [[ "$pid" == "$$" ]]; then
      continue
    fi
    target+=("$pid")
    printf 'Puerto %s -> PID %s (%s)\n' \
      "$port" "$pid" "$(ps -p "$pid" -o comm= 2>/dev/null || echo desconocido)"
  done

  if (( ${#target[@]} == 0 )); then
    echo "No hay ningún proceso escuchando en el puerto $port."
    exit 0
  fi

  if (( force )); then
    if ! kill -KILL "${target[@]}" 2>/dev/null; then
      echo "No se pudo terminar alguno de los procesos (¿permisos?)." >&2
      exit 1
    fi
    echo "Enviado SIGKILL a: ${target[*]}"
    exit 0
  fi

  if ! kill -TERM "${target[@]}" 2>/dev/null; then
    echo "No se pudo enviar SIGTERM a alguno de los procesos (¿permisos?)." >&2
    exit 1
  fi
  echo "Enviado SIGTERM a: ${target[*]}"

  # Espera hasta 5 segundos a que los procesos terminen.
  local remaining=() attempt
  for attempt in $(seq 1 20); do
    remaining=()
    for pid in "${target[@]}"; do
      if kill -0 "$pid" 2>/dev/null; then
        remaining+=("$pid")
      fi
    done
    if (( ${#remaining[@]} == 0 )); then
      echo "Proceso(s) terminado(s). Puerto $port libre."
      exit 0
    fi
    sleep 0.25
  done

  echo "Siguen activos tras SIGTERM; enviando SIGKILL a: ${remaining[*]}"
  if ! kill -KILL "${remaining[@]}" 2>/dev/null; then
    echo "No se pudo terminar alguno de los procesos (¿permisos?)." >&2
    exit 1
  fi

  sleep 0.1
  for pid in "${remaining[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
      echo "El proceso $pid sigue vivo." >&2
      exit 1
    fi
  done

  echo "Proceso(s) terminado(s). Puerto $port libre."
}

main "$@"
