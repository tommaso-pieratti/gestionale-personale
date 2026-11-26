ALTER TABLE utenti ADD COLUMN IF NOT EXISTS telegram_username VARCHAR(32) NULL AFTER telegram_id;
