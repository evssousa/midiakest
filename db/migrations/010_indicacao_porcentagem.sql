-- Desconto de indicação já abatido do valor da proposta, em centavos. O valor cheio é valor + desconto.
ALTER TABLE propostas ADD COLUMN IF NOT EXISTS desconto INT UNSIGNED NOT NULL DEFAULT 0 AFTER valor;
