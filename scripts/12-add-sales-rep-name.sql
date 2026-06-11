-- Add sales_rep_name column to bank_transfers table
ALTER TABLE public.bank_transfers
ADD COLUMN IF NOT EXISTS sales_rep_name TEXT;

-- Create index for sales_rep_name for faster filtering
CREATE INDEX IF NOT EXISTS idx_bank_transfers_sales_rep_name ON public.bank_transfers(sales_rep_name);

-- Update existing transfers to have sales_rep_name (if needed)
-- This will just ensure the column exists
COMMIT;
