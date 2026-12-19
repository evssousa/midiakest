-- Funcionários da agência. A conta principal continua nas variáveis do servidor (ADMIN_EMAIL). Listas separadas por vírgula, com os códigos de app/lib/acessos.ts.
CREATE TABLE IF NOT EXISTS funcionarios (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  -- Vazia até a pessoa abrir o convite.
  senha_hash VARCHAR(255) NOT NULL DEFAULT '',
  funcoes VARCHAR(200) NOT NULL DEFAULT '',
  extras VARCHAR(400) NOT NULL DEFAULT '',
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  -- Sobe quando a senha muda ou a conta é bloqueada: as sessões antigas deixam de valer.
  versao INT UNSIGNED NOT NULL DEFAULT 1,
  entrou_em DATETIME NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Link de uso único para criar a senha. Um por pessoa. Só o hash é guardado.
CREATE TABLE IF NOT EXISTS funcionario_links (
  funcionario_id INT UNSIGNED NOT NULL PRIMARY KEY,
  hash CHAR(64) NOT NULL UNIQUE,
  expira_em DATETIME NOT NULL,
  CONSTRAINT fk_funcionario_links FOREIGN KEY (funcionario_id) REFERENCES funcionarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Quem fez o quê no painel. O nome é copiado: continua legível se a conta for apagada.
CREATE TABLE IF NOT EXISTS equipe_registros (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  quem VARCHAR(120) NOT NULL,
  texto VARCHAR(400) NOT NULL,
  caminho VARCHAR(200) NOT NULL DEFAULT '',
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_equipe_registros (criado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Nome do funcionário que escreveu. Vazio: cliente ou conta principal.
ALTER TABLE mensagens ADD COLUMN IF NOT EXISTS por VARCHAR(120) NOT NULL DEFAULT '' AFTER autor;
