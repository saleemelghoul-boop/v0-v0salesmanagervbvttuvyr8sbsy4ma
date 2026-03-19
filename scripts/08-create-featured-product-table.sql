-- Create featured_product table for promoting a single product
CREATE TABLE IF NOT EXISTS featured_product (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id VARCHAR(255) NOT NULL,
  product_name VARCHAR(255) NOT NULL,
  image TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE featured_product ENABLE ROW LEVEL SECURITY;

-- Policy: Admins can manage featured product
CREATE POLICY "admins_can_manage_featured" ON featured_product
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role = 'admin'
    )
  );

-- Policy: Sales reps can view active featured product
CREATE POLICY "sales_reps_can_view_featured" ON featured_product
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role = 'sales_rep'
    )
  );

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_featured_active ON featured_product(is_active);
