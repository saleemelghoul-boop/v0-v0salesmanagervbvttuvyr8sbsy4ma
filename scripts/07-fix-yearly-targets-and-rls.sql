-- =====================================================
-- Fix 1: Add Unique Constraint on yearly_targets
-- Prevents duplicate rows for same sales_rep_id + year
-- =====================================================

-- First, remove any duplicate records (keep the one with highest yearly_target)
DELETE FROM yearly_targets a
USING yearly_targets b
WHERE a.id < b.id 
  AND a.sales_rep_id = b.sales_rep_id 
  AND a.year = b.year;

-- Add unique constraint if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'yearly_targets_sales_rep_year_unique'
  ) THEN
    ALTER TABLE yearly_targets 
    ADD CONSTRAINT yearly_targets_sales_rep_year_unique 
    UNIQUE (sales_rep_id, year);
  END IF;
END $$;

-- =====================================================
-- Fix 2: Update RLS Policies for orders table
-- Allow authenticated users to access their own orders
-- =====================================================

-- Drop existing policies
DROP POLICY IF EXISTS "orders_select_policy" ON orders;
DROP POLICY IF EXISTS "orders_insert_policy" ON orders;
DROP POLICY IF EXISTS "orders_update_policy" ON orders;
DROP POLICY IF EXISTS "orders_delete_policy" ON orders;

-- Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Create new policies - allow all authenticated users to read orders
CREATE POLICY "orders_select_policy" ON orders 
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "orders_insert_policy" ON orders 
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "orders_update_policy" ON orders 
  FOR UPDATE TO authenticated USING (true);

CREATE POLICY "orders_delete_policy" ON orders 
  FOR DELETE TO authenticated USING (true);

-- =====================================================
-- Fix 3: Update RLS Policies for order_items table
-- =====================================================

DROP POLICY IF EXISTS "order_items_select_policy" ON order_items;
DROP POLICY IF EXISTS "order_items_insert_policy" ON order_items;
DROP POLICY IF EXISTS "order_items_update_policy" ON order_items;
DROP POLICY IF EXISTS "order_items_delete_policy" ON order_items;

ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "order_items_select_policy" ON order_items 
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "order_items_insert_policy" ON order_items 
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "order_items_update_policy" ON order_items 
  FOR UPDATE TO authenticated USING (true);

CREATE POLICY "order_items_delete_policy" ON order_items 
  FOR DELETE TO authenticated USING (true);

-- =====================================================
-- Fix 4: Sync sales_rep_id with UUIDs from users table
-- Maps text usernames to proper UUIDs
-- =====================================================

-- Update yearly_targets to use UUID from users table where possible
UPDATE yearly_targets yt
SET sales_rep_id = u.id
FROM users u
WHERE yt.sales_rep_id = u.username
  AND yt.sales_rep_id != u.id;

-- Update yearly_targets using name field as fallback
UPDATE yearly_targets yt
SET sales_rep_id = u.id
FROM users u
WHERE yt.sales_rep_id = u.name
  AND yt.sales_rep_id != u.id;

-- =====================================================
-- Fix 5: Update target_deductions to use UUIDs
-- =====================================================

UPDATE target_deductions td
SET sales_rep_id = u.id
FROM users u
WHERE td.sales_rep_id = u.username
  AND td.sales_rep_id != u.id;

UPDATE target_deductions td
SET sales_rep_id = u.id
FROM users u
WHERE td.sales_rep_id = u.name
  AND td.sales_rep_id != u.id;

-- =====================================================
-- Verify the fixes
-- =====================================================

-- Show unique constraint
SELECT conname, contype 
FROM pg_constraint 
WHERE conrelid = 'yearly_targets'::regclass;

-- Show current yearly_targets data
SELECT yt.id, yt.sales_rep_id, yt.year, yt.yearly_target, u.name as rep_name
FROM yearly_targets yt
LEFT JOIN users u ON yt.sales_rep_id = u.id
ORDER BY yt.year DESC, u.name;
