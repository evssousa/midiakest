CREATE TABLE IF NOT EXISTS clientes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  whatsapp VARCHAR(40) NOT NULL DEFAULT '',
  senha_hash VARCHAR(255) NOT NULL,
  -- Sobe quando a senha muda: as sessões antigas deixam de valer.
  versao INT UNSIGNED NOT NULL DEFAULT 1,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE briefings
  ADD COLUMN IF NOT EXISTS cliente_id INT UNSIGNED NULL AFTER protocolo,
  ADD COLUMN IF NOT EXISTS prototipo_url VARCHAR(500) NULL AFTER estimativa,
  ALTER COLUMN status SET DEFAULT 'recebido';
ALTER TABLE briefings ADD CONSTRAINT fk_briefings_cliente FOREIGN KEY IF NOT EXISTS (cliente_id) REFERENCES clientes (id) ON DELETE SET NULL;

UPDATE briefings SET status = CASE status WHEN 'novo' THEN 'recebido' WHEN 'conversa' THEN 'analise' WHEN 'fechado' THEN 'desenvolvimento' WHEN 'perdido' THEN 'cancelado' ELSE status END;

CREATE TABLE IF NOT EXISTS pedido_eventos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  briefing_id INT UNSIGNED NOT NULL,
  status VARCHAR(20) NOT NULL,
  autor ENUM('cliente', 'agencia') NOT NULL,
  texto TEXT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_eventos_briefing FOREIGN KEY (briefing_id) REFERENCES briefings (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chamados (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  cliente_id INT UNSIGNED NOT NULL,
  briefing_id INT UNSIGNED NULL,
  assunto VARCHAR(160) NOT NULL,
  status ENUM('aberto', 'respondido', 'resolvido') NOT NULL DEFAULT 'aberto',
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_chamados_status (status, atualizado_em),
  CONSTRAINT fk_chamados_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE,
  CONSTRAINT fk_chamados_briefing FOREIGN KEY (briefing_id) REFERENCES briefings (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Recados do pedido (briefing_id) e conversas dos chamados (chamado_id).
CREATE TABLE IF NOT EXISTS mensagens (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  briefing_id INT UNSIGNED NULL,
  chamado_id INT UNSIGNED NULL,
  autor ENUM('cliente', 'agencia') NOT NULL,
  texto TEXT NOT NULL,
  lida TINYINT(1) NOT NULL DEFAULT 0,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_mensagens_briefing FOREIGN KEY (briefing_id) REFERENCES briefings (id) ON DELETE CASCADE,
  CONSTRAINT fk_mensagens_chamado FOREIGN KEY (chamado_id) REFERENCES chamados (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Links de uso único: 'convite' liga um pedido a uma conta; 'senha' cria uma senha nova. Só o hash é guardado.
CREATE TABLE IF NOT EXISTS links_acesso (
  hash CHAR(64) NOT NULL PRIMARY KEY,
  tipo ENUM('convite', 'senha') NOT NULL,
  briefing_id INT UNSIGNED NULL,
  cliente_id INT UNSIGNED NULL,
  expira_em DATETIME NOT NULL,
  CONSTRAINT fk_links_briefing FOREIGN KEY (briefing_id) REFERENCES briefings (id) ON DELETE CASCADE,
  CONSTRAINT fk_links_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
