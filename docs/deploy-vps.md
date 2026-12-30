# Deploy na VPS (Coolify)

Status: ✅ no ar em **https://midiakest.com.br** desde **2026-12-22**. Antes, de 18 a 22/12, rodou num endereço provisório (`sslip.io`,
contêiner `midiakest-prov` fora do Coolify), desligado na virada. O banco é o mesmo desde o começo.

| Item | Valor |
|---|---|
| Servidor | VPS Hostinger KVM 1, a mesma dos outros sites (`189.24.17.85`, sem AAAA) |
| Painel | Coolify 4 em `https://painel.midiakest.com.br`. SSH root só por chave (`~/.ssh/criasite_vps`). O endereço antigo, `painel.criasite.app`, continua valendo: o GitHub avisa por ele os deploys dos cinco sites (`/data/coolify/proxy/dynamic/painel-antigo.yaml`, não apagar) |
| App | projeto `midiakest` (`kpmo2ksd20hy8olbjrhl2qwm`) → app `midiakest` (`wtdybleod3xd7liy6o8sfqen`), `Dockerfile`, porta 3000, healthcheck `/robots.txt`, 768 MB |
| Deploy | **automático a cada push** na `main` (GitHub App `coolify-sites-evssousa`), troca sem queda |
| Domínios | `https://midiakest.com.br` (principal), `https://www.midiakest.com.br` e `http` → 301 |
| DNS | Hostinger (hPanel): A `@` e A `www` para `189.24.17.85`, TTL 300 |
| SSL | Let's Encrypt pelo Traefik do Coolify, renovação automática |
| Banco | `mariadb-sites` (projeto `bancos`), banco e usuário `midiakest`. Migrations rodam a cada início do app |
| Variáveis | no app do Coolify (`VITE_SITE_URL` também no build). Cópia em `projetos\_segredos\midiakest-vps.env` |

## Rótulos do proxy

Os mesmos do vibecoin, com o uuid deste app: `permanent=true` no `to-non-www` e no `redirect-to-https`. O `redirect-to-https`
é **compartilhado por todos os apps da VPS**: declarado diferente em um app, todo http da VPS dá 503. Antes de mudar rótulos,
ler "Rótulos do proxy" em `vibecoin/docs/deploy-vps.md` e as lições 13 e 14 de `criasite/docs/migracao-vps.md`.

## Cuidados

- Variável nova ou alterada no Coolify só entra no contêiner com **deploy** (o restart não basta).
- Os 4 sites ligados ao painel (criasite, vibecoin, respawnou, animeprofile) têm `MIDIAKEST_URL=https://midiakest.com.br`. Trocar o domínio
  daqui exige trocar lá também e fazer deploy de cada um.
- O aviso do Mercado Pago precisa apontar para `https://midiakest.com.br/api/mercadopago`.

## Comandos úteis (SSH `root@painel.midiakest.com.br`)

- Logs: `docker logs --since 1h $(docker ps -qf name=wtdybleod3xd7liy6o8sfqen)`
- Erros do proxy: `docker logs --since 10m coolify-proxy 2>&1 | grep -E 'ERR|defined multiple'`
