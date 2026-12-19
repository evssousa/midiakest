-- Chamado de quem ainda não tem conta: sem cliente_id, com nome e e-mail próprios. `conversa` é a cópia do que a pessoa falou com o assistente.
ALTER TABLE chamados
  MODIFY cliente_id INT UNSIGNED NULL,
  ADD COLUMN IF NOT EXISTS nome VARCHAR(120) NOT NULL DEFAULT '' AFTER cliente_id,
  ADD COLUMN IF NOT EXISTS email VARCHAR(190) NOT NULL DEFAULT '' AFTER nome,
  ADD COLUMN IF NOT EXISTS conversa MEDIUMTEXT NULL AFTER assunto;

-- Conversas com o assistente, sem ligação com a conta. `conversa` é o hash do código que fica no navegador. Apagadas depois de 30 dias.
CREATE TABLE IF NOT EXISTS assistente_mensagens (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  conversa CHAR(64) NOT NULL,
  autor ENUM('pessoa', 'robo') NOT NULL,
  texto TEXT NOT NULL,
  -- Só nas respostas: de onde veio e a página sugerida.
  fonte ENUM('ia', 'pronta', 'nenhuma', 'pessoa') NULL,
  link VARCHAR(80) NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_assistente_conversa (conversa, id),
  INDEX idx_assistente_data (criado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
