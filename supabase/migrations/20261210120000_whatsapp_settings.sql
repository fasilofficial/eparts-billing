-- Add Office WhatsApp gateway configuration fields to shop_settings
ALTER TABLE shop_settings
  ADD COLUMN IF NOT EXISTS wa_gateway_url TEXT,
  ADD COLUMN IF NOT EXISTS wa_api_key TEXT,
  ADD COLUMN IF NOT EXISTS wa_auto_notify_customer BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS wa_auto_notify_tech BOOLEAN NOT NULL DEFAULT FALSE;
