ALTER TABLE carburante_benzinai
  ADD COLUMN IF NOT EXISTS prezzi_aggiornati_il JSON NULL;
