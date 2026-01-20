-- =====================================================
-- Salim Alghoul Solutions - Teriaq Jadid
-- Security Fix: Set explicit search_path for functions
-- Date: 2026
-- =====================================================

-- This fixes the "Function Search Path Mutable" security warnings
-- by explicitly setting search_path to prevent security risks

-- =====================================================
-- 1. Fix update_sales_totals function
-- =====================================================

CREATE OR REPLACE FUNCTION public.update_sales_totals()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Update sales totals logic
  IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
    -- Calculate and update totals for the sales rep
    UPDATE users
    SET total_sales = (
      SELECT COALESCE(SUM(total), 0)
      FROM orders
      WHERE sales_rep_id = NEW.sales_rep_id
      AND status != 'deleted'
    )
    WHERE id = NEW.sales_rep_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE users
    SET total_sales = (
      SELECT COALESCE(SUM(total), 0)
      FROM orders
      WHERE sales_rep_id = OLD.sales_rep_id
      AND status != 'deleted'
    )
    WHERE id = OLD.sales_rep_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

-- =====================================================
-- 2. Fix update_target_totals function
-- =====================================================

CREATE OR REPLACE FUNCTION public.update_target_totals()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total_deductions DECIMAL(12, 2);
  yearly_amount DECIMAL(12, 2);
BEGIN
  IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
    -- Calculate total deductions for this sales rep and year
    SELECT COALESCE(SUM(amount), 0) INTO total_deductions
    FROM target_deductions
    WHERE sales_rep_id = NEW.sales_rep_id
    AND year = NEW.year;
    
    -- Get yearly target amount
    SELECT yearly_target INTO yearly_amount
    FROM yearly_targets
    WHERE sales_rep_id = NEW.sales_rep_id
    AND year = NEW.year;
    
    -- Update remaining amount
    IF yearly_amount IS NOT NULL THEN
      UPDATE yearly_targets
      SET remaining_amount = yearly_amount - total_deductions,
          updated_at = NOW()
      WHERE sales_rep_id = NEW.sales_rep_id
      AND year = NEW.year;
    END IF;
    
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    -- Recalculate after deletion
    SELECT COALESCE(SUM(amount), 0) INTO total_deductions
    FROM target_deductions
    WHERE sales_rep_id = OLD.sales_rep_id
    AND year = OLD.year;
    
    SELECT yearly_target INTO yearly_amount
    FROM yearly_targets
    WHERE sales_rep_id = OLD.sales_rep_id
    AND year = OLD.year;
    
    IF yearly_amount IS NOT NULL THEN
      UPDATE yearly_targets
      SET remaining_amount = yearly_amount - total_deductions,
          updated_at = NOW()
      WHERE sales_rep_id = OLD.sales_rep_id
      AND year = OLD.year;
    END IF;
    
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

-- =====================================================
-- 3. Fix update_target_calculation function
-- =====================================================

CREATE OR REPLACE FUNCTION public.update_target_calculation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total_deductions DECIMAL(12, 2);
BEGIN
  -- Calculate total deductions
  SELECT COALESCE(SUM(amount), 0) INTO total_deductions
  FROM target_deductions
  WHERE sales_rep_id = NEW.sales_rep_id
  AND year = NEW.year;
  
  -- Update remaining amount
  NEW.remaining_amount := NEW.yearly_target - total_deductions;
  NEW.updated_at := NOW();
  
  RETURN NEW;
END;
$$;

-- =====================================================
-- 4. Fix update_totals function
-- =====================================================

CREATE OR REPLACE FUNCTION public.update_totals()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
    -- Update order total from order items
    UPDATE orders
    SET total = (
      SELECT COALESCE(SUM(quantity * price), 0)
      FROM order_items
      WHERE order_id = NEW.order_id
    )
    WHERE id = NEW.order_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE orders
    SET total = (
      SELECT COALESCE(SUM(quantity * price), 0)
      FROM order_items
      WHERE order_id = OLD.order_id
    )
    WHERE id = OLD.order_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

-- =====================================================
-- 5. Create additional helper functions with secure search_path
-- =====================================================

-- Function to get user role securely
CREATE OR REPLACE FUNCTION public.get_user_role(user_id TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role TEXT;
BEGIN
  SELECT role INTO user_role
  FROM users
  WHERE id = user_id;
  RETURN user_role;
END;
$$;

-- Function to check if user is admin
CREATE OR REPLACE FUNCTION public.is_admin(user_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM users
    WHERE id = user_id
    AND role = 'admin'
    AND is_active = true
  );
END;
$$;

-- Function to get sales rep's orders count
CREATE OR REPLACE FUNCTION public.get_rep_orders_count(rep_id TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  order_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO order_count
  FROM orders
  WHERE sales_rep_id = rep_id
  AND status != 'deleted';
  RETURN order_count;
END;
$$;

-- Function to get sales rep's total sales
CREATE OR REPLACE FUNCTION public.get_rep_total_sales(rep_id TEXT)
RETURNS DECIMAL(12, 2)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total DECIMAL(12, 2);
BEGIN
  SELECT COALESCE(SUM(orders.total), 0) INTO total
  FROM orders
  WHERE sales_rep_id = rep_id
  AND status = 'printed';
  RETURN total;
END;
$$;

-- =====================================================
-- 6. Grant execute permissions
-- =====================================================

GRANT EXECUTE ON FUNCTION public.get_user_role(TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.is_admin(TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_rep_orders_count(TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_rep_total_sales(TEXT) TO authenticated, anon;

-- =====================================================
-- Security Fix Complete - Salim Alghoul Solutions
-- =====================================================
