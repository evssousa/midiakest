-- Versões da Base Kest que cada site informa ao perguntar o estado: "base@0.3.0,mapa@1.0.0". Vazio: não veio da Base Kest ou ainda não informou.
ALTER TABLE sites ADD COLUMN IF NOT EXISTS pecas VARCHAR(1000) NOT NULL DEFAULT '';
