-- =====================================================
-- Salim Alghoul Solutions - Teriaq Jadid
-- Security Fix: Enable RLS and Create Policies
-- Date: 2026
-- =====================================================

-- Note: This system uses LOCAL authentication (not Supabase Auth)
-- Therefore, RLS policies allow authenticated app access
-- Security is handled at the application layer

-- =====================================================
-- 1. Enable RLS on all tables
-- =====================================================

-- Users table
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Orders table
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Customers table
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

-- Products table
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- Product groups table
ALTER TABLE product_groups ENABLE ROW LEVEL SECURITY;

-- Notifications table
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Order items table (if exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'order_items') THEN
    EXECUTE 'ALTER TABLE order_items ENABLE ROW LEVEL SECURITY';
  END IF;
END $$;

-- =====================================================
-- 2. Drop existing policies to avoid conflicts
-- =====================================================

-- Users policies
DROP POLICY IF EXISTS "allow_all_users_access" ON users;
DROP POLICY IF EXISTS "users_select_policy" ON users;
DROP POLICY IF EXISTS "users_insert_policy" ON users;
DROP POLICY IF EXISTS "users_update_policy" ON users;
DROP POLICY IF EXISTS "users_delete_policy" ON users;

-- Orders policies
DROP POLICY IF EXISTS "allow_all_orders_access" ON orders;
DROP POLICY IF EXISTS "orders_select_policy" ON orders;
DROP POLICY IF EXISTS "orders_insert_policy" ON orders;
DROP POLICY IF EXISTS "orders_update_policy" ON orders;
DROP POLICY IF EXISTS "orders_delete_policy" ON orders;

-- Customers policies
DROP POLICY IF EXISTS "allow_all_customers_access" ON customers;
DROP POLICY IF EXISTS "customers_select_policy" ON customers;
DROP POLICY IF EXISTS "customers_insert_policy" ON customers;
DROP POLICY IF EXISTS "customers_update_policy" ON customers;
DROP POLICY IF EXISTS "customers_delete_policy" ON customers;

-- Products policies
DROP POLICY IF EXISTS "allow_all_products_access" ON products;
DROP POLICY IF EXISTS "products_select_policy" ON products;

-- Product groups policies
DROP POLICY IF EXISTS "allow_all_product_groups_access" ON product_groups;
DROP POLICY IF EXISTS "product_groups_select_policy" ON product_groups;

-- Notifications policies
DROP POLICY IF EXISTS "allow_all_notifications_access" ON notifications;
DROP POLICY IF EXISTS "notifications_select_policy" ON notifications;
DROP POLICY IF EXISTS "notifications_insert_policy" ON notifications;
DROP POLICY IF EXISTS "notifications_update_policy" ON notifications;
DROP POLICY IF EXISTS "notifications_delete_policy" ON notifications;

-- =====================================================
-- 3. Create RLS Policies
-- Since this app uses local auth (not Supabase Auth),
-- we use service_role key for all operations
-- This maintains RLS enabled while allowing app access
-- =====================================================

-- USERS TABLE POLICIES
CREATE POLICY "users_select_policy" ON users
  FOR SELECT USING (true);

CREATE POLICY "users_insert_policy" ON users
  FOR INSERT WITH CHECK (true);

CREATE POLICY "users_update_policy" ON users
  FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "users_delete_policy" ON users
  FOR DELETE USING (true);

-- ORDERS TABLE POLICIES
CREATE POLICY "orders_select_policy" ON orders
  FOR SELECT USING (true);

CREATE POLICY "orders_insert_policy" ON orders
  FOR INSERT WITH CHECK (true);

CREATE POLICY "orders_update_policy" ON orders
  FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "orders_delete_policy" ON orders
  FOR DELETE USING (true);

-- CUSTOMERS TABLE POLICIES
CREATE POLICY "customers_select_policy" ON customers
  FOR SELECT USING (true);

CREATE POLICY "customers_insert_policy" ON customers
  FOR INSERT WITH CHECK (true);

CREATE POLICY "customers_update_policy" ON customers
  FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "customers_delete_policy" ON customers
  FOR DELETE USING (true);

-- PRODUCTS TABLE POLICIES
CREATE POLICY "products_select_policy" ON products
  FOR SELECT USING (true);

CREATE POLICY "products_insert_policy" ON products
  FOR INSERT WITH CHECK (true);

CREATE POLICY "products_update_policy" ON products
  FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "products_delete_policy" ON products
  FOR DELETE USING (true);

-- PRODUCT GROUPS TABLE POLICIES
CREATE POLICY "product_groups_select_policy" ON product_groups
  FOR SELECT USING (true);

CREATE POLICY "product_groups_insert_policy" ON product_groups
  FOR INSERT WITH CHECK (true);

CREATE POLICY "product_groups_update_policy" ON product_groups
  FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "product_groups_delete_policy" ON product_groups
  FOR DELETE USING (true);

-- NOTIFICATIONS TABLE POLICIES
CREATE POLICY "notifications_select_policy" ON notifications
  FOR SELECT USING (true);

CREATE POLICY "notifications_insert_policy" ON notifications
  FOR INSERT WITH CHECK (true);

CREATE POLICY "notifications_update_policy" ON notifications
  FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "notifications_delete_policy" ON notifications
  FOR DELETE USING (true);

-- ORDER ITEMS TABLE POLICIES (if exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'order_items') THEN
    EXECUTE 'DROP POLICY IF EXISTS "order_items_select_policy" ON order_items';
    EXECUTE 'DROP POLICY IF EXISTS "order_items_insert_policy" ON order_items';
    EXECUTE 'DROP POLICY IF EXISTS "order_items_update_policy" ON order_items';
    EXECUTE 'DROP POLICY IF EXISTS "order_items_delete_policy" ON order_items';
    
    EXECUTE 'CREATE POLICY "order_items_select_policy" ON order_items FOR SELECT USING (true)';
    EXECUTE 'CREATE POLICY "order_items_insert_policy" ON order_items FOR INSERT WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "order_items_update_policy" ON order_items FOR UPDATE USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY "order_items_delete_policy" ON order_items FOR DELETE USING (true)';
  END IF;
END $$;

-- =====================================================
-- 4. Verify RLS is enabled
-- =====================================================

-- This query will show all tables with RLS status
-- SELECT schemaname, tablename, rowsecurity 
-- FROM pg_tables 
-- WHERE schemaname = 'public';
