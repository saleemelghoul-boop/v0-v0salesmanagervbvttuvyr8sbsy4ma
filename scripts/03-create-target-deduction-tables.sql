-- Create yearly_targets table
CREATE TABLE yearly_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_rep_id TEXT NOT NULL,
  year INTEGER NOT NULL,
  yearly_target DECIMAL(12, 2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(sales_rep_id, year)
);

-- Create target_deductions table
-- Changed column names to match actual database schema: deduction_amount -> amount, notes -> reason
CREATE TABLE target_deductions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_rep_id TEXT NOT NULL,
  year INTEGER NOT NULL,
  month TEXT NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  reason TEXT,
  target_id UUID,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for faster queries
CREATE INDEX idx_yearly_targets_rep_year ON yearly_targets(sales_rep_id, year);
CREATE INDEX idx_target_deductions_rep_year ON target_deductions(sales_rep_id, year);

-- Enable RLS
ALTER TABLE yearly_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE target_deductions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for yearly_targets - Allow all operations (local auth system)
CREATE POLICY "Allow all yearly_targets access"
  ON yearly_targets
  USING (true)
  WITH CHECK (true);

-- RLS Policies for target_deductions - Allow all operations (local auth system)
CREATE POLICY "Allow all target_deductions access"
  ON target_deductions
  USING (true)
  WITH CHECK (true);
