-- Posts do Instagram gerados em /admin/redes. A imagem não fica guardada: é refeita a partir de `dados` (JSON com os campos).
-- imagem: só quando a pessoa envia a própria foto (JPEG já reduzido).
-- feito_por: id do funcionário, ou 0 para a conta principal.
CREATE TABLE IF NOT EXISTS redes_posts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tipo VARCHAR(20) NOT NULL,
  formato VARCHAR(20) NOT NULL,
  titulo VARCHAR(200) NOT NULL DEFAULT '',
  dados TEXT NOT NULL,
  imagem MEDIUMBLOB NULL,
  feito_por INT UNSIGNED NOT NULL DEFAULT 0,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  publicado_em DATETIME NULL,
  KEY ix_redes_posts_atualizado (atualizado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
