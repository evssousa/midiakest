-- Celulares e computadores que recebem avisos. No lado da agência, funcionario_id vazio é a conta principal.
CREATE TABLE IF NOT EXISTS aparelhos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  lado ENUM('cliente', 'agencia') NOT NULL,
  cliente_id INT UNSIGNED NULL,
  funcionario_id INT UNSIGNED NULL,
  endereco VARCHAR(1000) NOT NULL,
  endereco_hash CHAR(64) NOT NULL,
  p256dh VARCHAR(200) NOT NULL,
  auth VARCHAR(100) NOT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_aparelhos (lado, endereco_hash),
  CONSTRAINT fk_aparelhos_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE,
  CONSTRAINT fk_aparelhos_funcionario FOREIGN KEY (funcionario_id) REFERENCES funcionarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Arquivos das conversas. Ficam no banco para entrar na mesma cópia de segurança. `mini` só existe em imagens conferidas.
CREATE TABLE IF NOT EXISTS arquivos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  mensagem_id INT UNSIGNED NOT NULL,
  nome VARCHAR(160) NOT NULL,
  tipo VARCHAR(60) NOT NULL,
  tamanho INT UNSIGNED NOT NULL,
  mini MEDIUMBLOB NULL,
  dados MEDIUMBLOB NOT NULL,
  CONSTRAINT fk_arquivos_mensagem FOREIGN KEY (mensagem_id) REFERENCES mensagens (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- responsavel: id do funcionário, ou 0 para a conta principal. `conferencia`: JSON com quem marcou cada item da entrega.
ALTER TABLE briefings
  ADD COLUMN IF NOT EXISTS responsavel INT UNSIGNED NULL,
  ADD COLUMN IF NOT EXISTS prazo DATE NULL,
  ADD COLUMN IF NOT EXISTS prazo_avisado DATE NULL,
  ADD COLUMN IF NOT EXISTS conferencia TEXT NULL,
  ADD COLUMN IF NOT EXISTS indicado_por INT UNSIGNED NULL;
ALTER TABLE briefings ADD CONSTRAINT fk_briefings_indicado FOREIGN KEY IF NOT EXISTS (indicado_por) REFERENCES clientes (id) ON DELETE SET NULL;

ALTER TABLE chamados
  ADD COLUMN IF NOT EXISTS responsavel INT UNSIGNED NULL,
  ADD COLUMN IF NOT EXISTS nota TINYINT UNSIGNED NULL,
  ADD COLUMN IF NOT EXISTS nota_texto VARCHAR(1000) NOT NULL DEFAULT '';

-- Separada de `mensagens` de propósito: nada do que o cliente lê vem desta tabela.
CREATE TABLE IF NOT EXISTS chamado_notas (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  chamado_id INT UNSIGNED NOT NULL,
  por VARCHAR(120) NOT NULL,
  texto TEXT NOT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notas_chamado FOREIGN KEY (chamado_id) REFERENCES chamados (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS respostas_prontas (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(80) NOT NULL,
  texto TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO respostas_prontas (titulo, texto)
SELECT * FROM (
  SELECT 'Recebemos o pedido' AS titulo, 'Olá, {nome}! Recebemos o seu pedido e já estamos lendo as respostas. Se precisarmos de mais alguma informação, escrevemos por aqui.' AS texto
  UNION ALL SELECT 'Pedir logo e fotos', 'Olá, {nome}! Para continuar, precisamos da logo e das fotos que você quer usar. Você pode enviar por aqui mesmo, no botão "Anexar arquivos".'
  UNION ALL SELECT 'Pedir mais detalhes do problema', 'Olá, {nome}! Para a gente encontrar o problema, conte em qual página aconteceu, o que você fez e o que apareceu. Se puder, envie uma foto da tela.'
  UNION ALL SELECT 'Problema resolvido', 'Olá, {nome}! Já corrigimos. Pode conferir, por favor? Se ainda aparecer algo, responda por aqui.'
) x WHERE NOT EXISTS (SELECT 1 FROM respostas_prontas);

-- Comentários presos a um ponto do protótipo. rx e ry: posição dentro do elemento, de 0 a 1.
CREATE TABLE IF NOT EXISTS marcacoes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  briefing_id INT UNSIGNED NOT NULL,
  caminho VARCHAR(500) NOT NULL,
  seletor VARCHAR(600) NOT NULL,
  trecho VARCHAR(160) NOT NULL DEFAULT '',
  rx DECIMAL(6,5) NOT NULL,
  ry DECIMAL(6,5) NOT NULL,
  largura INT UNSIGNED NOT NULL,
  texto VARCHAR(2000) NOT NULL,
  enviada TINYINT(1) NOT NULL DEFAULT 0,
  feita TINYINT(1) NOT NULL DEFAULT 0,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_marcacoes_briefing FOREIGN KEY (briefing_id) REFERENCES briefings (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- falhas: verificações seguidas sem resposta. caiu_em: desde quando está caído. relatorio: último mês avisado ao cliente.
ALTER TABLE sites
  ADD COLUMN IF NOT EXISTS falhas TINYINT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS caiu_em DATETIME NULL,
  ADD COLUMN IF NOT EXISTS relatorio CHAR(7) NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS site_dias (
  site_id INT UNSIGNED NOT NULL,
  dia DATE NOT NULL,
  visitas INT UNSIGNED NOT NULL DEFAULT 0,
  checagens INT UNSIGNED NOT NULL DEFAULT 0,
  falhas INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (site_id, dia),
  CONSTRAINT fk_site_dias FOREIGN KEY (site_id) REFERENCES sites (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS site_trabalhos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  site_id INT UNSIGNED NOT NULL,
  dia DATE NOT NULL,
  texto VARCHAR(400) NOT NULL,
  por VARCHAR(120) NOT NULL,
  INDEX idx_site_trabalhos (site_id, dia),
  CONSTRAINT fk_site_trabalhos FOREIGN KEY (site_id) REFERENCES sites (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- O que o cliente pode comprar sozinho. O pedido copia nome e valor: mudar a lista não muda o que já foi comprado.
CREATE TABLE IF NOT EXISTS extras (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  descricao VARCHAR(400) NOT NULL DEFAULT '',
  valor INT UNSIGNED NOT NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS extra_pedidos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  briefing_id INT UNSIGNED NOT NULL,
  cobranca_id INT UNSIGNED NOT NULL UNIQUE,
  nome VARCHAR(100) NOT NULL,
  detalhes VARCHAR(2000) NOT NULL DEFAULT '',
  feito_em DATETIME NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_extra_briefing FOREIGN KEY (briefing_id) REFERENCES briefings (id) ON DELETE RESTRICT,
  CONSTRAINT fk_extra_cobranca FOREIGN KEY (cobranca_id) REFERENCES cobrancas (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS depoimentos (
  briefing_id INT UNSIGNED NOT NULL PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  negocio VARCHAR(160) NOT NULL DEFAULT '',
  texto VARCHAR(800) NOT NULL,
  autoriza TINYINT(1) NOT NULL DEFAULT 0,
  publicado TINYINT(1) NOT NULL DEFAULT 0,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_depoimentos FOREIGN KEY (briefing_id) REFERENCES briefings (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Indicação: cada cliente tem um código, e o crédito é um extrato (positivo entra, negativo sai), em centavos.
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS codigo CHAR(8) NULL UNIQUE;
CREATE TABLE IF NOT EXISTS creditos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  cliente_id INT UNSIGNED NOT NULL,
  valor INT NOT NULL,
  motivo VARCHAR(200) NOT NULL,
  -- Pedido indicado que gerou o crédito: uma vez só.
  indicado_id INT UNSIGNED NULL UNIQUE,
  cobranca_id INT UNSIGNED NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_creditos_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE,
  CONSTRAINT fk_creditos_indicado FOREIGN KEY (indicado_id) REFERENCES briefings (id) ON DELETE SET NULL,
  CONSTRAINT fk_creditos_cobranca FOREIGN KEY (cobranca_id) REFERENCES cobrancas (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Confirmação em duas etapas: segredo cifrado e códigos de emergência. A conta principal guarda o mesmo em `configuracoes`.
ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS duas_etapas TEXT NULL;
