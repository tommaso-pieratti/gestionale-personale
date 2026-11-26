ALTER TABLE carburante_rifornimenti
    ADD COLUMN IF NOT EXISTS prezzo_carburante DECIMAL(16,3) NULL AFTER litri;

START TRANSACTION;

-- Ricava il prezzo dai litri originali prima dell'arrotondamento.
UPDATE carburante_rifornimenti
SET prezzo_carburante = ((2 * importo * 1000 + litri) DIV (2 * litri)) / 1000,
    aggiornato_il = aggiornato_il
WHERE prezzo_carburante IS NULL;

UPDATE carburante_rifornimenti
SET litri = ROUND(litri, 2),
    aggiornato_il = aggiornato_il
WHERE litri <> ROUND(litri, 2);

COMMIT;

ALTER TABLE carburante_rifornimenti
    MODIFY COLUMN litri DECIMAL(12,2) NOT NULL,
    MODIFY COLUMN prezzo_carburante DECIMAL(16,3) NOT NULL;
