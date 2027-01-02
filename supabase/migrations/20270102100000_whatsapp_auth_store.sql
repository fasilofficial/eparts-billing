-- Store Baileys WhatsApp linked-device credentials & Signal keys in Supabase
-- so stateless hosts (e.g. Render Free tier) keep the session across restarts.
CREATE TABLE IF NOT EXISTS whatsapp_auth_keys (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
