-- Final setup for bank_transfers table with proper RLS

-- Drop existing policies to start fresh
DROP POLICY IF EXISTS "bank_transfers_select_all" ON public.bank_transfers;
DROP POLICY IF EXISTS "bank_transfers_insert_all" ON public.bank_transfers;
DROP POLICY IF EXISTS "bank_transfers_update_all" ON public.bank_transfers;
DROP POLICY IF EXISTS "bank_transfers_delete_all" ON public.bank_transfers;

-- Ensure table exists with correct schema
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
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes if they don't exist
CREATE INDEX IF NOT EXISTS idx_bank_transfers_sales_rep_id ON public.bank_transfers(sales_rep_id);
CREATE INDEX IF NOT EXISTS idx_bank_transfers_status ON public.bank_transfers(status);
CREATE INDEX IF NOT EXISTS idx_bank_transfers_created_at ON public.bank_transfers(created_at DESC);

-- Re-enable RLS
ALTER TABLE public.bank_transfers ENABLE ROW LEVEL SECURITY;

-- Create new simple, permissive policies
CREATE POLICY "bank_transfers_select_policy" 
ON public.bank_transfers FOR SELECT 
TO authenticated
USING (true);

CREATE POLICY "bank_transfers_insert_policy" 
ON public.bank_transfers FOR INSERT 
TO authenticated
WITH CHECK (true);

CREATE POLICY "bank_transfers_update_policy" 
ON public.bank_transfers FOR UPDATE 
TO authenticated
USING (true)
WITH CHECK (true);

-- Grant permissions to authenticated role
GRANT SELECT, INSERT, UPDATE ON public.bank_transfers TO authenticated;
