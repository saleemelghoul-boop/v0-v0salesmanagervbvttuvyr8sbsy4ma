-- =====================================================
-- Track the last rep edit of a submitted order (before printing).
--
-- Editing itself is locked by order status: reps can only update
-- orders that are still "pending". Once sales marks the order as
-- "printed", the same update no longer matches and editing closes.
--
-- No existing column, RLS policy, printing logic, bank transfers,
-- dental center permissions, or order_source values are changed.
-- The app keeps working if this script has not been applied yet;
-- only the "last edited" timestamp stays empty until it runs.
-- =====================================================

ALTER TABLE orders ADD COLUMN IF NOT EXISTS last_edited_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS last_edited_by TEXT;
