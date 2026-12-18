-- Dados que entram no contrato.
ALTER TABLE clientes
  ADD COLUMN IF NOT EXISTS nome_legal VARCHAR(160) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS documento VARCHAR(14) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS endereco VARCHAR(300) NOT NULL DEFAULT '';

-- Dinheiro sempre em centavos.
CREATE TABLE IF NOT EXISTS propostas (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  briefing_id INT UNSIGNED NOT NULL,
  plano ENUM('entrega', 'gestao') NOT NULL,
  escopo TEXT NOT NULL,
  prazo VARCHAR(200) NOT NULL,
  valor INT UNSIGNED NOT NULL,
  mensal INT UNSIGNED NOT NULL DEFAULT 0,
  validade DATE NOT NULL,
  status ENUM('enviada', 'aceita', 'recusada', 'substituida') NOT NULL DEFAULT 'enviada',
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  respondido_em DATETIME NULL,
  CONSTRAINT fk_propostas_briefing FOREIGN KEY (briefing_id) REFERENCES briefings (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Contrato assinado é prova: impede apagar o pedido e guarda o texto exato que a pessoa leu.
CREATE TABLE IF NOT EXISTS contratos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  briefing_id INT UNSIGNED NOT NULL,
  proposta_id INT UNSIGNED NOT NULL UNIQUE,
  cliente_id INT UNSIGNED NULL,
  texto LONGTEXT NOT NULL,
  hash CHAR(64) NOT NULL,
  nome VARCHAR(160) NOT NULL,
  documento VARCHAR(14) NOT NULL,
  email VARCHAR(190) NOT NULL,
  ip VARCHAR(64) NOT NULL,
  navegador VARCHAR(300) NOT NULL,
  assinado_em DATETIME NOT NULL,
  CONSTRAINT fk_contratos_briefing FOREIGN KEY (briefing_id) REFERENCES briefings (id) ON DELETE RESTRICT,
  CONSTRAINT fk_contratos_proposta FOREIGN KEY (proposta_id) REFERENCES propostas (id) ON DELETE RESTRICT,
  CONSTRAINT fk_contratos_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- `chave` impede cobrança repetida: parcela1, parcela2, o mês (2027-01) ou um código da cobrança avulsa.
CREATE TABLE IF NOT EXISTS cobrancas (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  briefing_id INT UNSIGNED NOT NULL,
  chave VARCHAR(40) NOT NULL,
  tipo ENUM('parcela1', 'parcela2', 'mensalidade', 'avulsa') NOT NULL,
  descricao VARCHAR(160) NOT NULL,
  valor INT UNSIGNED NOT NULL,
  vencimento DATE NOT NULL,
  status ENUM('aberta', 'paga', 'cancelada') NOT NULL DEFAULT 'aberta',
  link VARCHAR(500) NULL,
  informado_em DATETIME NULL,
  pago_em DATETIME NULL,
  forma VARCHAR(30) NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_cobrancas_chave (briefing_id, chave),
  INDEX idx_cobrancas_status (status, vencimento),
  CONSTRAINT fk_cobrancas_briefing FOREIGN KEY (briefing_id) REFERENCES briefings (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assinaturas (
  briefing_id INT UNSIGNED NOT NULL PRIMARY KEY,
  valor INT UNSIGNED NOT NULL,
  dia TINYINT UNSIGNED NOT NULL,
  -- Primeiro mês cobrado (AAAA-MM).
  inicio CHAR(7) NOT NULL,
  ativa TINYINT(1) NOT NULL DEFAULT 1,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_assinaturas_briefing FOREIGN KEY (briefing_id) REFERENCES briefings (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
