-- SUPABASE DATABASE INSPECTION SCRIPT
-- Run this in your Supabase SQL Editor to see the exact structure

-- 1. Check all tables
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;

-- 2. Check the 'orders' table structure
SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'orders' ORDER BY ordinal_position;

-- 3. Check all draft-related orders
SELECT id, status, sales_rep_id, customer_id, customer_name, created_at FROM orders WHERE status = 'draft' LIMIT 10;

-- 4. Check how many drafts exist and their distribution
SELECT status, COUNT(*) as count, COUNT(DISTINCT sales_rep_id) as unique_reps FROM orders GROUP BY status;

-- 5. Check if there's a 'draft_orders' or 'manager_drafts' table
SELECT * FROM information_schema.tables WHERE table_schema = 'public' AND (table_name LIKE '%draft%' OR table_name LIKE '%manager%');

-- 6. Show the full schema of orders table (columns, types, constraints)
\d+ orders;

-- 7. If drafts table exists separately, check its structure
SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'drafts' ORDER BY ordinal_position;

-- 8. Check RLS policies on orders table
SELECT schemaname, tablename, policyname, permissive, qual, with_check FROM pg_policies WHERE tablename = 'orders';
