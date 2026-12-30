-- =====================================================
-- Add explicit order source without touching existing columns or data
-- rep          = sales rep order
-- dental_center = dental center order
-- Existing rows are backfilled from the dental center account marker
-- already stored in users.email (dcprofile:...). The application also
-- derives the source from that marker when this column is not present yet.
-- =====================================================

ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_source TEXT;

-- Backfill orders that belong to dental center accounts
UPDATE orders o
SET order_source = 'dental_center'
FROM users u
WHERE o.sales_rep_id = u.id
  AND (o.order_source IS NULL OR o.order_source NOT IN ('rep', 'dental_center'))
  AND (u.role = 'dental_center' OR u.email LIKE 'dcprofile:%');

-- Everything else is a sales rep order
UPDATE orders
SET order_source = 'rep'
WHERE order_source IS NULL OR order_source NOT IN ('rep', 'dental_center');

ALTER TABLE orders ALTER COLUMN order_source SET DEFAULT 'rep';

ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_order_source_check;
ALTER TABLE orders
  ADD CONSTRAINT orders_order_source_check
  CHECK (order_source IN ('rep', 'dental_center'));

CREATE INDEX IF NOT EXISTS orders_order_source_idx ON orders (order_source);

-- RLS policies and all existing columns (including ones used by bank
-- transfers and printing) are intentionally left unchanged.
