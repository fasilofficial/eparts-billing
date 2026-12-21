-- Add warranty_period to repair_items and issues array to intake_receipts
ALTER TABLE repair_items
  ADD COLUMN IF NOT EXISTS warranty_period TEXT;

ALTER TABLE intake_receipts
  ADD COLUMN IF NOT EXISTS issues TEXT[] NOT NULL DEFAULT '{}';
