#!/usr/bin/env bash
# Publica o código local, inclusive alterações ainda sem commit. Não faz git pull.
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
if [[ "${1:-}" == "--help" ]]; then
  echo "Uso: bash scripts/deploy_sustenido.sh [--dry-run]"
  echo "Atualiza Server/sustenido e Front na VPS usando scripts/ops/config.sh."
  echo "--dry-run: mostra as transferências, sem build nem alterações remotas."
  exit 0
fi
DRY_RUN=0
case "${1:-}" in '') ;; --dry-run) DRY_RUN=1 ;; *) echo "Argumento inválido. Use --help." >&2; exit 1 ;; esac
CONFIG_FILE="${OPS_CONFIG:-$SCRIPT_DIR/ops/config.sh}"
[[ -f "$CONFIG_FILE" ]] || { echo "Configuração ausente: $CONFIG_FILE" >&2; exit 1; }
# shellcheck source=/dev/null
source "$CONFIG_FILE"
: "${REMOTE_SERVER:?Defina REMOTE_SERVER}"
: "${SUSTENIDO_REMOTE_APP_DIR:?Defina SUSTENIDO_REMOTE_APP_DIR}"
: "${SUSTENIDO_FRONT_SITE_DIR:?Defina SUSTENIDO_FRONT_SITE_DIR}"
: "${SUSTENIDO_FRONT_BACKUP_DIR:?Defina SUSTENIDO_FRONT_BACKUP_DIR}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"
# Restringe os destinos para não publicar acidentalmente no Live.
[[ "$SUSTENIDO_REMOTE_APP_DIR" == /home/sustenido && "$SUSTENIDO_FRONT_SITE_DIR" == /home/sustenido/site && "$SUSTENIDO_FRONT_BACKUP_DIR" == /home/sustenido/site_bkp && "$COMPOSE_FILE" == docker-compose.yml ]] || {
  echo "Destinos diferentes do Sustenido atual. Revise a configuração antes de adaptar o script." >&2; exit 1;
}
[[ "$REMOTE_SERVER" =~ ^[a-zA-Z0-9_.@:-]+$ ]] || exit 1
for tool in ssh rsync npm; do command -v "$tool" >/dev/null || { echo "Comando ausente: $tool" >&2; exit 1; }; done
LOCAL_SERVER="$REPO_DIR/Server/sustenido"
for file in docker-compose.yml node/index.js python/Dockerfile; do [[ -f "$LOCAL_SERVER/$file" ]] || { echo "Arquivo ausente: $file" >&2; exit 1; }; done
SYNC_FLAGS=(-az --itemize-changes)
[[ "$DRY_RUN" == 0 ]] || SYNC_FLAGS+=(--dry-run)
# Sem --delete: preserva arquivos de execução e dados existentes na VPS.
copy_backend() {
  rsync "${SYNC_FLAGS[@]}" "$LOCAL_SERVER/docker-compose.yml" "$REMOTE_SERVER:$SUSTENIDO_REMOTE_APP_DIR/"
  for folder in node python; do
    rsync "${SYNC_FLAGS[@]}" --exclude='.env*' --exclude='node_modules/' \
      --exclude='__pycache__/' --exclude='*.pyc' --exclude='.venv/' --exclude='venv/' \
      --exclude='env/' --exclude='ex/' --exclude='downloads/' --exclude='uploads/' \
      --exclude='*.log' --exclude='*.ses' --exclude='*.db' \
      "$LOCAL_SERVER/$folder/" "$REMOTE_SERVER:$SUSTENIDO_REMOTE_APP_DIR/$folder/"
  done
}
if [[ "$DRY_RUN" == 1 ]]; then
  copy_backend
  echo "Frontend: Front/dist/ -> $REMOTE_SERVER:$SUSTENIDO_FRONT_SITE_DIR/ (build gerado na execução real)."
  exit 0
fi
trap 'echo "Publicação interrompida. Algumas etapas podem ter sido aplicadas; confira a saída e os backups na VPS." >&2' ERR
printf 'Publicando Sustenido em %s:%s\n' "$REMOTE_SERVER" "$SUSTENIDO_REMOTE_APP_DIR"
# Prepara e valida o frontend antes de modificar a VPS.
(cd "$REPO_DIR/Front" && npm ci && npm test && npm run build:sustenido)
node - "$REPO_DIR/Front/dist" <<'JS'
const fs = require('fs'), path = require('path');
let expected = false;
function scan(dir) {
 for (const item of fs.readdirSync(dir, {withFileTypes:true})) {
  const p = path.join(dir,item.name);
  if(item.isDirectory()) scan(p);
  else if (/\.(js|html|json)$/.test(item.name)) {
   const s = fs.readFileSync(p,'utf8');
   if(s.includes('https://api.live.eloygomes.com')) throw Error('Build contém API do Live: '+p);
   expected ||= s.includes('https://api.sustenido.eloygomes.com');
  }
 }
}
scan(process.argv[2]);
if(!expected) throw Error('API Sustenido não encontrada no build');
JS
ssh "$REMOTE_SERVER" 'bash -s' <<'REMOTE'
set -euo pipefail
cd /home/sustenido
test -f .env
test -f docker-compose.yml
docker compose version >/dev/null
stamp=$(date +%Y%m%d-%H%M%S)
backup="/home/sustenido/deploy-backups/$stamp"
mkdir -p "$backup"
tar --exclude=node_modules --exclude=__pycache__ --exclude=.env --exclude=.env.local --exclude=env --exclude=ex --exclude=.venv --exclude=venv --exclude=downloads --exclude=uploads --exclude='*.log' -czf "$backup/backend.tar.gz" docker-compose.yml node python
if [ -d site ]; then cp -a site "$backup/site"; fi
printf 'Backup: %s\n' "$backup"
REMOTE
copy_backend
ssh "$REMOTE_SERVER" 'bash -s' <<'REMOTE'
set -euo pipefail
cd /home/sustenido
docker compose config --quiet
# Recria somente backend e scraper, preservando o banco e seus volumes.
docker compose up -d --build --no-deps node python_scraper
# Só remove o container legado se ele pertencer ao mesmo projeto Compose.
legacy=sustenido_python_socketio_container
if docker container inspect "$legacy" >/dev/null 2>&1; then
  current=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project"}}' sustenido_node_api_container)
  old=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project"}}' "$legacy")
  service=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' "$legacy")
  if [ -n "$current" ] && [ "$current" = "$old" ] && [ "$service" = python_socketio ]; then
    docker rm -f "$legacy"
  else
    echo 'Container legado preservado: identificação Compose diferente.' >&2
  fi
fi
# Aguarda os serviços antes de publicar o frontend.
for attempt in $(seq 1 60); do
  if docker compose exec -T node node -e 'fetch("http://localhost:3000/health").then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))' &&
     docker compose exec -T python_scraper python -c 'import urllib.request; urllib.request.urlopen("http://localhost:8000/health", timeout=5)'; then
    docker compose ps
    exit 0
  fi
  sleep 5
done
docker compose logs --tail 60 node python_scraper
exit 1
REMOTE
# Backup adicional do site imediatamente antes da sincronização.
ssh "$REMOTE_SERVER" 'mkdir -p /home/sustenido/site /home/sustenido/site_bkp; cp -a /home/sustenido/site/. /home/sustenido/site_bkp/'
rsync -az --delete --itemize-changes "$REPO_DIR/Front/dist/" "$REMOTE_SERVER:$SUSTENIDO_FRONT_SITE_DIR/"
echo 'Publicação concluída: https://sustenido.eloygomes.com'
echo 'Backups disponíveis em /home/sustenido/deploy-backups/.'
