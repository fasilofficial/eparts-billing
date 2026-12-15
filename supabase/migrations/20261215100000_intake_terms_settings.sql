-- Add English and Malayalam Terms & Conditions for Device Intake Receipts
ALTER TABLE shop_settings
  ADD COLUMN IF NOT EXISTS intake_terms_en TEXT,
  ADD COLUMN IF NOT EXISTS intake_terms_ml TEXT;
