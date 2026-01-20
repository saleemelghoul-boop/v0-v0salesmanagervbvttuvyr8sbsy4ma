-- Fix RLS policies for yearly_targets table
-- This script enables RLS but allows all operations since the app uses custom authentication

-- First, drop any existing restrictive policies
DROP POLICY IF EXISTS "Allow all access" ON yearly_targets;
DROP POLICY IF EXISTS "Allow select" ON yearly_targets;
DROP POLICY IF EXISTS "Allow insert" ON yearly_targets;
DROP POLICY IF EXISTS "Allow update" ON yearly_targets;
DROP POLICY IF EXISTS "Allow delete" ON yearly_targets;

-- Create a permissive policy that allows all operations
-- The app uses custom authentication (not Supabase Auth), so we allow all access
CREATE POLICY "Allow all access" ON yearly_targets
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Also fix target_deductions table if it has the same issue
DROP POLICY IF EXISTS "Allow all access" ON target_deductions;
DROP POLICY IF EXISTS "Allow select" ON target_deductions;
DROP POLICY IF EXISTS "Allow insert" ON target_deductions;
DROP POLICY IF EXISTS "Allow update" ON target_deductions;
DROP POLICY IF EXISTS "Allow delete" ON target_deductions;

CREATE POLICY "Allow all access" ON target_deductions
  FOR ALL
  USING (true)
  WITH CHECK (true);
