-- Create broadcast_messages table for admin messages
CREATE TABLE IF NOT EXISTS broadcast_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message TEXT NOT NULL,
  message_type TEXT DEFAULT 'info' CHECK (message_type IN ('motivation', 'warning', 'info')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  
  -- Add foreign key constraint
  CONSTRAINT fk_created_by FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Enable RLS
ALTER TABLE broadcast_messages ENABLE ROW LEVEL SECURITY;

-- Policy: Admins can create and update messages
CREATE POLICY "admins_can_manage_messages" ON broadcast_messages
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

-- Policy: Sales reps can view all active messages
CREATE POLICY "sales_reps_can_view_messages" ON broadcast_messages
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.role = 'sales_rep'
    )
  );

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_broadcast_active ON broadcast_messages(is_active, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_broadcast_created_at ON broadcast_messages(created_at DESC);
