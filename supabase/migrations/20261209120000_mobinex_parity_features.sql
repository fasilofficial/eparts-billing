-- Add repair intake & internal tracking columns to repair_items
ALTER TABLE repair_items
  ADD COLUMN IF NOT EXISTS device_lock TEXT,
  ADD COLUMN IF NOT EXISTS accessories TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS collected_by TEXT,
  ADD COLUMN IF NOT EXISTS internal_components JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Create shop_settings table for in-app branding & receipt configuration
CREATE TABLE IF NOT EXISTS shop_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  shop_name TEXT NOT NULL DEFAULT 'E REPAIR INNOVATIVE',
  owner_name TEXT,
  phone TEXT,
  email TEXT,
  address TEXT DEFAULT 'ERepair Innovative|Shalom Building LIC Junction,|Pattom, Thiruvananthapuram,|Kerala. Pin 695004',
  gstin TEXT,
  logo_url TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Seed a default row if none exists
INSERT INTO shop_settings (shop_name, address)
SELECT
  'E REPAIR INNOVATIVE',
  'ERepair Innovative|Shalom Building LIC Junction,|Pattom, Thiruvananthapuram,|Kerala. Pin 695004'
WHERE NOT EXISTS (SELECT 1 FROM shop_settings);
