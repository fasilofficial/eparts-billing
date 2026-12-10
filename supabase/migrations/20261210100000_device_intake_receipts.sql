-- Create intake_receipts table for proof-of-device-received receipts prior to full repair entry
CREATE TABLE IF NOT EXISTS intake_receipts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  number TEXT UNIQUE NOT NULL,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  device_brand TEXT,
  device_model TEXT NOT NULL,
  serial_number TEXT,
  condition_notes TEXT,
  accessories TEXT[] NOT NULL DEFAULT '{}',
  device_lock TEXT,
  collected_by TEXT,
  received_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'Pending Inspection',
  repair_id UUID REFERENCES repairs(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_intake_receipts_branch_id ON intake_receipts(branch_id);
CREATE INDEX IF NOT EXISTS idx_intake_receipts_customer_id ON intake_receipts(customer_id);
