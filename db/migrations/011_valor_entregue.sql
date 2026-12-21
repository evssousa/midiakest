-- Site cuidado: quanto o mesmo projeto custaria como site entregue, em centavos, já sem o desconto de indicação.
-- É a base da diferença para quem quiser levar o site. 0: não se aplica.
ALTER TABLE propostas ADD COLUMN IF NOT EXISTS valor_entregue INT UNSIGNED NOT NULL DEFAULT 0 AFTER desconto;
