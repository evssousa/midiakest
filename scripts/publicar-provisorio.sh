#!/usr/bin/env bash
# Publica o último commit no endereço provisório da VPS (fora do Coolify, sem GitHub).
# Uso, na pasta do site: bash scripts/publicar-provisorio.sh
# Só mexe no contêiner "midiakest-prov" e em /srv/sites/midiakest. As variáveis ficam em /srv/sites/midiakest/app.env.
set -euo pipefail
cd "$(dirname "$0")/.."

HOST=midiakest.189-24-17-85.sslip.io
SSH=(ssh -i ~/.ssh/criasite_vps -o BatchMode=yes root@painel.criasite.app)

[ -z "$(git status --porcelain)" ] || echo "Aviso: há mudanças sem commit; só o último commit será publicado."

git -c core.autocrlf=false archive --format=tar HEAD | "${SSH[@]}" "rm -rf /srv/sites/midiakest/src && mkdir -p /srv/sites/midiakest/src && tar -x -C /srv/sites/midiakest/src"

"${SSH[@]}" "HOST=$HOST bash -s" <<'REMOTO'
set -euo pipefail
cd /srv/sites/midiakest
test -s app.env
antiga=$(docker image inspect -f '{{.Id}}' midiakest:prov 2>/dev/null || true)
docker build -q --build-arg VITE_SITE_URL="https://$HOST" -t midiakest:prov src
docker rm -f midiakest-prov >/dev/null 2>&1 || true
docker run -d --name midiakest-prov --restart unless-stopped --network coolify --memory 512m \
  --env-file app.env --log-opt max-size=5m --log-opt max-file=2 \
  -l traefik.enable=true \
  -l traefik.docker.network=coolify \
  -l "traefik.http.routers.midiakest-prov.rule=Host(\`$HOST\`)" \
  -l traefik.http.routers.midiakest-prov.entrypoints=https \
  -l traefik.http.routers.midiakest-prov.tls=true \
  -l traefik.http.routers.midiakest-prov.tls.certresolver=letsencrypt \
  -l traefik.http.routers.midiakest-prov.middlewares=midiakest-prov-noindex \
  -l traefik.http.routers.midiakest-prov.service=midiakest-prov \
  -l "traefik.http.routers.midiakest-prov-http.rule=Host(\`$HOST\`)" \
  -l traefik.http.routers.midiakest-prov-http.entrypoints=http \
  -l traefik.http.routers.midiakest-prov-http.middlewares=midiakest-prov-https \
  -l traefik.http.routers.midiakest-prov-http.service=midiakest-prov \
  -l traefik.http.middlewares.midiakest-prov-https.redirectscheme.scheme=https \
  -l "traefik.http.middlewares.midiakest-prov-noindex.headers.customresponseheaders.X-Robots-Tag=noindex, nofollow" \
  -l traefik.http.services.midiakest-prov.loadbalancer.server.port=3000 \
  midiakest:prov >/dev/null
for i in $(seq 60); do
  s=$(docker inspect -f '{{.State.Health.Status}}' midiakest-prov)
  [ "$s" = healthy ] && break
  sleep 2
done
docker logs midiakest-prov 2>&1 | tail -5
echo "estado: $s"
[ "$s" = healthy ]
# Apaga só a imagem anterior deste site, para não encher o disco.
nova=$(docker image inspect -f '{{.Id}}' midiakest:prov)
if [ -n "$antiga" ] && [ "$antiga" != "$nova" ]; then docker rmi "$antiga" >/dev/null 2>&1 || true; fi
REMOTO
echo "No ar: https://$HOST"
