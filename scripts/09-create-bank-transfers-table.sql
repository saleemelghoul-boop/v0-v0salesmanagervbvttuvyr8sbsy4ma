-- Create bank_transfers table for managing bank transfer payments
CREATE TABLE IF NOT EXISTS public.bank_transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_rep_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  transfer_number TEXT NOT NULL UNIQUE,
  amount DECIMAL(10, 2) NOT NULL,
  transfer_date TIMESTAMP NOT NULL,
  transfer_image_url TEXT,
  transfer_image_size INT,
  status TEXT DEFAULT 'pending',
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_bank_transfers_sales_rep_id ON public.bank_transfers(sales_rep_id);
CREATE INDEX IF NOT EXISTS idx_bank_transfers_customer_id ON public.bank_transfers(customer_id);
CREATE INDEX IF NOT EXISTS idx_bank_transfers_status ON public.bank_transfers(status);
CREATE INDEX IF NOT EXISTS idx_bank_transfers_created_at ON public.bank_transfers(created_at DESC);

-- Enable RLS
ALTER TABLE public.bank_transfers ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read all transfers
CREATE POLICY "Allow authenticated users to read bank transfers"
ON public.bank_transfers FOR SELECT
USING (auth.role() = 'authenticated');

-- Allow authenticated users to insert transfers
CREATE POLICY "Allow authenticated users to insert transfers"
ON public.bank_transfers FOR INSERT
WITH CHECK (auth.role() = 'authenticated');

-- Allow authenticated users to update transfers
CREATE POLICY "Allow authenticated users to update transfers"
ON public.bank_transfers FOR UPDATE
USING (auth.role() = 'authenticated')
WITH CHECK (auth.role() = 'authenticated');
