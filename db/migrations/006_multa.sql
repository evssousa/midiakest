-- Multa recebida junto com a mensalidade, em centavos. Enquanto a cobrança está aberta, o site calcula na hora.
ALTER TABLE cobrancas ADD COLUMN IF NOT EXISTS multa INT UNSIGNED NOT NULL DEFAULT 0 AFTER valor;
