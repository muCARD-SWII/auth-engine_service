#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

# Cargar credenciales del .env
if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

CB_USER="${COUCHBASE_USERNAME:-Administrator}"
CB_PASS="${COUCHBASE_PASSWORD:-password}"
CB_BUCKET="${COUCHBASE_BUCKET:-users}"
CB_PORT="8091"
IDENTITY_PORT="${PORT:-3001}"

cb_exec() {
  docker compose exec -T couchbase "$@"
}

# Ejecuta un comando y tolera "already exists"
cb_idempotent() {
  local desc="$1"; shift
  local out
  if out=$(cb_exec "$@" 2>&1); then
    echo "    ✓ ${desc}"
  elif echo "$out" | grep -qiE "already exist"; then
    echo "    ✓ ${desc} (ya existía)"
  else
    echo "    ✗ ${desc} falló:"
    echo "$out"
    return 1
  fi
}

wait_http() {
  local url="$1" desc="$2" tries="${3:-60}"
  for _ in $(seq 1 "$tries"); do
    if curl -sf "$url" >/dev/null 2>&1; then return 0; fi
    sleep 2
  done
  echo "  ✗ Timeout esperando ${desc} (${url})"
  return 1
}

wait_http_auth() {
  local url="$1" desc="$2" tries="${3:-60}"
  for _ in $(seq 1 "$tries"); do
    if curl -sf -u "${CB_USER}:${CB_PASS}" "$url" >/dev/null 2>&1; then return 0; fi
    sleep 2
  done
  echo "  ✗ Timeout esperando ${desc} (${url})"
  return 1
}

echo "==> [1/6] Levantando Couchbase..."
docker compose up -d couchbase

echo "==> [2/6] Esperando a Couchbase en http://localhost:${CB_PORT}..."
wait_http "http://localhost:${CB_PORT}/" "Couchbase HTTP"

echo "==> [3/6] Verificando inicialización del clúster..."
if curl -sf -u "${CB_USER}:${CB_PASS}" "http://localhost:${CB_PORT}/pools/default" >/dev/null 2>&1; then
  echo "    ✓ Clúster ya inicializado"
else
  echo "    → Inicializando clúster..."
  cb_exec couchbase-cli cluster-init \
    --cluster localhost \
    --cluster-username "${CB_USER}" \
    --cluster-password "${CB_PASS}" \
    --cluster-ramsize 512 \
    --services data,index,query
  wait_http_auth "http://localhost:${CB_PORT}/pools/default" "Clúster listo"
  echo "    ✓ Clúster inicializado"
fi

echo "==> [4/6] Creando bucket '${CB_BUCKET}'..."
cb_idempotent "Bucket ${CB_BUCKET}" couchbase-cli bucket-create \
  --cluster localhost \
  --username "${CB_USER}" --password "${CB_PASS}" \
  --bucket "${CB_BUCKET}" \
  --bucket-type couchbase \
  --bucket-ramsize 256

echo "    → Esperando a que el bucket esté online..."
wait_http_auth "http://localhost:${CB_PORT}/pools/default/buckets/${CB_BUCKET}" "Bucket ${CB_BUCKET}"

echo "==> [5/6] Creando scope 'identity' y colecciones..."
cb_idempotent "Scope identity" couchbase-cli collection-manage \
  --cluster localhost \
  --username "${CB_USER}" --password "${CB_PASS}" \
  --bucket "${CB_BUCKET}" \
  --create-scope identity

for col in users recovery_codes; do
  cb_idempotent "Colección identity.${col}" couchbase-cli collection-manage \
    --cluster localhost \
    --username "${CB_USER}" --password "${CB_PASS}" \
    --bucket "${CB_BUCKET}" \
    --create-collection "identity.${col}"
done

echo "==> [6/6] Levantando identity..."
docker compose up -d identity

echo "    → Esperando a que identity responda /ready (crea los índices al arrancar)..."
wait_http "http://localhost:${IDENTITY_PORT}/ready" "identity /ready" 90

echo ""
echo "✅ Todo listo."
echo "   Identity:  http://localhost:${IDENTITY_PORT}"
echo "   Swagger:   http://localhost:${IDENTITY_PORT}/api-docs"
echo "   JWKS:      http://localhost:${IDENTITY_PORT}/.well-known/jwks.json"
echo "   Couchbase: http://localhost:${CB_PORT}  (${CB_USER} / ${CB_PASS})"