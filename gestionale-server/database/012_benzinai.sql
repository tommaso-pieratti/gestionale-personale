CREATE TABLE IF NOT EXISTS carburante_benzinai (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  utente_id INT UNSIGNED NOT NULL,
  marca VARCHAR(100) NOT NULL,
  nome VARCHAR(150) NOT NULL,
  indirizzo VARCHAR(255) NOT NULL,
  luogo VARCHAR(150) NOT NULL,
  citta VARCHAR(150) NOT NULL,
  prezzi JSON NOT NULL,
  KEY idx_benzinai_utente (utente_id, nome),
  CONSTRAINT fk_benzinai_utente FOREIGN KEY (utente_id) REFERENCES utenti(id)
) ENGINE=InnoDB;

ALTER TABLE carburante_rifornimenti
  ADD COLUMN IF NOT EXISTS benzinaio_id INT UNSIGNED NULL,
  ADD CONSTRAINT fk_rifornimenti_benzinaio
    FOREIGN KEY (benzinaio_id) REFERENCES carburante_benzinai(id) ON DELETE SET NULL;
