-- Impostare @nome, @cognome, @email e @telegram_id sulla stessa connessione.
CREATE TABLE IF NOT EXISTS utenti (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    cognome VARCHAR(100) NOT NULL,
    email VARCHAR(254) NOT NULL,
    telegram_id BIGINT UNSIGNED NULL,
    attivo BOOLEAN NOT NULL DEFAULT TRUE,
    proprietario_legacy TINYINT UNSIGNED NULL,
    creato_il DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    aggiornato_il DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    UNIQUE KEY uq_utenti_email (email),
    UNIQUE KEY uq_utenti_telegram (telegram_id),
    UNIQUE KEY uq_utenti_legacy (proprietario_legacy),
    CONSTRAINT chk_utenti_legacy CHECK (proprietario_legacy IS NULL OR proprietario_legacy = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO utenti (nome, cognome, email, telegram_id, proprietario_legacy)
SELECT @nome, @cognome, @email, @telegram_id, 1
WHERE NOT EXISTS (SELECT 1 FROM utenti WHERE proprietario_legacy = 1);

SET @proprietario = (SELECT id FROM utenti WHERE proprietario_legacy = 1);

ALTER TABLE conti ADD COLUMN IF NOT EXISTS utente_id INT UNSIGNED NULL;
UPDATE conti SET utente_id = @proprietario WHERE utente_id IS NULL;
ALTER TABLE conti
    MODIFY COLUMN utente_id INT UNSIGNED NOT NULL,
    ADD INDEX IF NOT EXISTS idx_conti_utente (utente_id),
    ADD FOREIGN KEY IF NOT EXISTS fk_conti_utente (utente_id) REFERENCES utenti(id);

ALTER TABLE movimenti ADD COLUMN IF NOT EXISTS utente_id INT UNSIGNED NULL;
UPDATE movimenti SET utente_id = @proprietario WHERE utente_id IS NULL;
ALTER TABLE movimenti
    MODIFY COLUMN utente_id INT UNSIGNED NOT NULL,
    ADD INDEX IF NOT EXISTS idx_movimenti_utente (utente_id),
    ADD FOREIGN KEY IF NOT EXISTS fk_movimenti_utente (utente_id) REFERENCES utenti(id);

ALTER TABLE salvadanai ADD COLUMN IF NOT EXISTS utente_id INT UNSIGNED NULL;
UPDATE salvadanai SET utente_id = @proprietario WHERE utente_id IS NULL;
ALTER TABLE salvadanai
    MODIFY COLUMN utente_id INT UNSIGNED NOT NULL,
    ADD INDEX IF NOT EXISTS idx_salvadanai_utente (utente_id),
    ADD FOREIGN KEY IF NOT EXISTS fk_salvadanai_utente (utente_id) REFERENCES utenti(id);

ALTER TABLE operazioni_salvadanai ADD COLUMN IF NOT EXISTS utente_id INT UNSIGNED NULL;
UPDATE operazioni_salvadanai SET utente_id = @proprietario WHERE utente_id IS NULL;
ALTER TABLE operazioni_salvadanai
    MODIFY COLUMN utente_id INT UNSIGNED NOT NULL,
    ADD INDEX IF NOT EXISTS idx_operazioni_salvadanai_utente (utente_id),
    ADD FOREIGN KEY IF NOT EXISTS fk_operazioni_salvadanai_utente (utente_id) REFERENCES utenti(id);

ALTER TABLE carburante_auto ADD COLUMN IF NOT EXISTS utente_id INT UNSIGNED NULL;
UPDATE carburante_auto SET utente_id = @proprietario WHERE utente_id IS NULL;
ALTER TABLE carburante_auto
    MODIFY COLUMN utente_id INT UNSIGNED NOT NULL,
    ADD INDEX IF NOT EXISTS idx_carburante_auto_utente (utente_id),
    ADD FOREIGN KEY IF NOT EXISTS fk_carburante_auto_utente (utente_id) REFERENCES utenti(id);

ALTER TABLE carburante_rifornimenti ADD COLUMN IF NOT EXISTS utente_id INT UNSIGNED NULL;
UPDATE carburante_rifornimenti SET utente_id = @proprietario WHERE utente_id IS NULL;
ALTER TABLE carburante_rifornimenti
    MODIFY COLUMN utente_id INT UNSIGNED NOT NULL,
    ADD INDEX IF NOT EXISTS idx_carburante_rifornimenti_utente (utente_id),
    ADD FOREIGN KEY IF NOT EXISTS fk_carburante_rifornimenti_utente (utente_id) REFERENCES utenti(id);

ALTER TABLE archivio_cartelle ADD COLUMN IF NOT EXISTS utente_id INT UNSIGNED NULL;
UPDATE archivio_cartelle SET utente_id = @proprietario WHERE utente_id IS NULL;
ALTER TABLE archivio_cartelle
    MODIFY COLUMN utente_id INT UNSIGNED NOT NULL,
    ADD INDEX IF NOT EXISTS idx_archivio_cartelle_utente (utente_id),
    ADD FOREIGN KEY IF NOT EXISTS fk_archivio_cartelle_utente (utente_id) REFERENCES utenti(id);

ALTER TABLE archivio_documenti ADD COLUMN IF NOT EXISTS utente_id INT UNSIGNED NULL;
UPDATE archivio_documenti SET utente_id = @proprietario WHERE utente_id IS NULL;
ALTER TABLE archivio_documenti
    MODIFY COLUMN utente_id INT UNSIGNED NOT NULL,
    ADD INDEX IF NOT EXISTS idx_archivio_documenti_utente (utente_id),
    ADD FOREIGN KEY IF NOT EXISTS fk_archivio_documenti_utente (utente_id) REFERENCES utenti(id);

ALTER TABLE archivio_sessioni ADD COLUMN IF NOT EXISTS utente_id INT UNSIGNED NULL;
UPDATE archivio_sessioni SET utente_id = @proprietario WHERE utente_id IS NULL;
ALTER TABLE archivio_sessioni
    MODIFY COLUMN utente_id INT UNSIGNED NOT NULL,
    ADD INDEX IF NOT EXISTS idx_archivio_sessioni_utente (utente_id),
    ADD FOREIGN KEY IF NOT EXISTS fk_archivio_sessioni_utente (utente_id) REFERENCES utenti(id);
