-- Allows the admin alert card to delete promoter_activity rows and store dismissed alert keys
-- in the notifications table. Safe to run multiple times.

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'notifications_select_policy'
  ) THEN
    CREATE POLICY "notifications_select_policy" ON notifications
      FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'notifications_insert_policy'
  ) THEN
    CREATE POLICY "notifications_insert_policy" ON notifications
      FOR INSERT WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'notifications_update_policy'
  ) THEN
    CREATE POLICY "notifications_update_policy" ON notifications
      FOR UPDATE USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'notifications_delete_policy'
  ) THEN
    CREATE POLICY "notifications_delete_policy" ON notifications
      FOR DELETE USING (true);
  END IF;
END
$$;
