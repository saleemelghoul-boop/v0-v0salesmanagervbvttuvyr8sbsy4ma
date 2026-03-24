-- Drop existing policies to recreate them correctly
DROP POLICY IF EXISTS "Allow authenticated users to read" ON public.bank_transfers;
DROP POLICY IF EXISTS "Allow authenticated users to insert" ON public.bank_transfers;
DROP POLICY IF EXISTS "Allow authenticated users to update" ON public.bank_transfers;
DROP POLICY IF EXISTS "Allow authenticated users to read bank transfers" ON public.bank_transfers;
DROP POLICY IF EXISTS "Allow authenticated users to insert transfers" ON public.bank_transfers;
DROP POLICY IF EXISTS "Allow authenticated users to update transfers" ON public.bank_transfers;

-- Disable RLS temporarily to ensure data can be inserted
ALTER TABLE public.bank_transfers DISABLE ROW LEVEL SECURITY;

-- Re-enable RLS with simpler policies
ALTER TABLE public.bank_transfers ENABLE ROW LEVEL SECURITY;

-- Create simple policy allowing anyone to read
CREATE POLICY "bank_transfers_select_all" 
ON public.bank_transfers FOR SELECT 
USING (true);

-- Create policy allowing anyone to insert
CREATE POLICY "bank_transfers_insert_all" 
ON public.bank_transfers FOR INSERT 
WITH CHECK (true);

-- Create policy allowing anyone to update
CREATE POLICY "bank_transfers_update_all" 
ON public.bank_transfers FOR UPDATE 
USING (true)
WITH CHECK (true);

-- Create policy allowing anyone to delete
CREATE POLICY "bank_transfers_delete_all" 
ON public.bank_transfers FOR DELETE 
USING (true);
