-- Add auto-send intake receipt toggle to shop_settings
ALTER TABLE shop_settings
  ADD COLUMN IF NOT EXISTS wa_auto_send_intake BOOLEAN NOT NULL DEFAULT FALSE;
