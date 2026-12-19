-- Sites de clientes que respondem ao painel. `ligado` é o último estado registrado no histórico; o estado de verdade é calculado na hora.
CREATE TABLE IF NOT EXISTS sites (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  briefing_id INT UNSIGNED NULL UNIQUE,
  nome VARCHAR(160) NOT NULL,
  endereco VARCHAR(300) NOT NULL DEFAULT '',
  -- SHA-256 da chave que fica no servidor do site. A chave em si não é guardada.
  chave_hash CHAR(64) NOT NULL UNIQUE,
  modo ENUM('auto', 'ligado', 'desligado') NOT NULL DEFAULT 'auto',
  ligado TINYINT(1) NOT NULL DEFAULT 1,
  visto_em DATETIME NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sites_briefing FOREIGN KEY (briefing_id) REFERENCES briefings (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_eventos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  site_id INT UNSIGNED NOT NULL,
  autor ENUM('automatico', 'agencia') NOT NULL,
  texto VARCHAR(400) NOT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_site_eventos (site_id, id),
  CONSTRAINT fk_site_eventos_site FOREIGN KEY (site_id) REFERENCES sites (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cada tentativa de pagamento pelo Mercado Pago. `valor` é o que foi pedido (com a multa do dia). `problema` pede uma pessoa.
CREATE TABLE IF NOT EXISTS pagamentos_mp (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  cobranca_id INT UNSIGNED NOT NULL,
  order_id VARCHAR(64) NULL UNIQUE,
  valor INT UNSIGNED NOT NULL,
  link VARCHAR(1000) NOT NULL DEFAULT '',
  status ENUM('aberto', 'pago', 'encerrado', 'estornado') NOT NULL DEFAULT 'aberto',
  problema VARCHAR(400) NOT NULL DEFAULT '',
  expira_em DATETIME NOT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pagamentos_mp (status, criado_em),
  CONSTRAINT fk_pagamentos_mp_cobranca FOREIGN KEY (cobranca_id) REFERENCES cobrancas (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 0: nenhum lembrete. 1: avisou que vai vencer. 2: avisou que atrasou.
ALTER TABLE cobrancas ADD COLUMN IF NOT EXISTS lembrete TINYINT UNSIGNED NOT NULL DEFAULT 0;
