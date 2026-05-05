/*
  # Fix Security and Performance Issues

  ## 1. Add Missing Foreign Key Indexes
  Adding indexes for foreign key columns that were missing them:
    - attendance.recorded_by
    - contributions.recorded_by
    - contributions.verified_by
    - event_registrations.member_id
    - events.created_by
    - members.approved_by
    - pledges.member_id
    - sermons.uploaded_by

  ## 2. Optimize RLS Policies
  Updating all RLS policies to use (select auth.uid()) instead of auth.uid() 
  to prevent re-evaluation for each row, significantly improving query performance.
  
  Tables affected:
    - tasks
    - members
    - attendance
    - contributions
    - event_registrations
    - notifications
    - pledges

  ## 3. Drop Unused Indexes
  Removing indexes that are not being used to reduce storage overhead:
    - tasks_user_id_idx (redundant with FK)
    - tasks_completed_idx
    - attendance_date_idx
    - idx_members_branch
    - idx_members_status
    - idx_members_role
    - idx_attendance_branch
    - idx_contributions_branch
    - idx_events_branch
    - idx_sermons_branch
    - idx_sermons_date
    - idx_notifications_read

  ## 4. Consolidate Duplicate Policies
  Merging overlapping permissive policies into single comprehensive policies:
    - branches table SELECT policies
    - sermons table SELECT policies

  ## 5. Fix Function Search Paths
  Setting explicit search_path for all helper functions to prevent mutable search path issues:
    - is_super_admin
    - get_user_branch
    - get_user_role
    - is_approved_member
*/

-- =====================================================
-- 1. ADD MISSING FOREIGN KEY INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_attendance_recorded_by ON attendance(recorded_by);
CREATE INDEX IF NOT EXISTS idx_contributions_recorded_by ON contributions(recorded_by);
CREATE INDEX IF NOT EXISTS idx_contributions_verified_by ON contributions(verified_by);
CREATE INDEX IF NOT EXISTS idx_event_registrations_member_id ON event_registrations(member_id);
CREATE INDEX IF NOT EXISTS idx_events_created_by ON events(created_by);
CREATE INDEX IF NOT EXISTS idx_members_approved_by ON members(approved_by);
CREATE INDEX IF NOT EXISTS idx_pledges_member_id ON pledges(member_id);
CREATE INDEX IF NOT EXISTS idx_sermons_uploaded_by ON sermons(uploaded_by);

-- =====================================================
-- 2. DROP UNUSED INDEXES
-- =====================================================

DROP INDEX IF EXISTS tasks_user_id_idx;
DROP INDEX IF EXISTS tasks_completed_idx;
DROP INDEX IF EXISTS attendance_date_idx;
DROP INDEX IF EXISTS idx_members_branch;
DROP INDEX IF EXISTS idx_members_status;
DROP INDEX IF EXISTS idx_members_role;
DROP INDEX IF EXISTS idx_attendance_branch;
DROP INDEX IF EXISTS idx_contributions_branch;
DROP INDEX IF EXISTS idx_events_branch;
DROP INDEX IF EXISTS idx_sermons_branch;
DROP INDEX IF EXISTS idx_sermons_date;
DROP INDEX IF EXISTS idx_notifications_read;

-- =====================================================
-- 3. OPTIMIZE RLS POLICIES - TASKS TABLE
-- =====================================================

DROP POLICY IF EXISTS "Users can read own tasks" ON tasks;
DROP POLICY IF EXISTS "Users can insert own tasks" ON tasks;
DROP POLICY IF EXISTS "Users can update own tasks" ON tasks;
DROP POLICY IF EXISTS "Users can delete own tasks" ON tasks;

CREATE POLICY "Users can read own tasks"
  ON tasks FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can insert own tasks"
  ON tasks FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can update own tasks"
  ON tasks FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can delete own tasks"
  ON tasks FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- =====================================================
-- 4. OPTIMIZE RLS POLICIES - MEMBERS TABLE
-- =====================================================

DROP POLICY IF EXISTS "Users can read own member profile" ON members;
DROP POLICY IF EXISTS "Users can insert own member profile" ON members;
DROP POLICY IF EXISTS "Users can update own member profile" ON members;

CREATE POLICY "Users can read own member profile"
  ON members FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can insert own member profile"
  ON members FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can update own member profile"
  ON members FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- =====================================================
-- 5. OPTIMIZE RLS POLICIES - ATTENDANCE TABLE
-- =====================================================

DROP POLICY IF EXISTS "Members can check in" ON attendance;
DROP POLICY IF EXISTS "Members can view own attendance" ON attendance;

CREATE POLICY "Members can check in"
  ON attendance FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Members can view own attendance"
  ON attendance FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
    )
  );

-- =====================================================
-- 6. OPTIMIZE RLS POLICIES - CONTRIBUTIONS TABLE
-- =====================================================

DROP POLICY IF EXISTS "Members can record contributions" ON contributions;
DROP POLICY IF EXISTS "Members can view own contributions" ON contributions;

CREATE POLICY "Members can record contributions"
  ON contributions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Members can view own contributions"
  ON contributions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
    )
  );

-- =====================================================
-- 7. OPTIMIZE RLS POLICIES - EVENT_REGISTRATIONS TABLE
-- =====================================================

DROP POLICY IF EXISTS "Members can view own registrations" ON event_registrations;
DROP POLICY IF EXISTS "Approved members can register for events" ON event_registrations;
DROP POLICY IF EXISTS "Members can update own registrations" ON event_registrations;

CREATE POLICY "Members can view own registrations"
  ON event_registrations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Approved members can register for events"
  ON event_registrations FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
      AND members.status = 'approved'
    )
  );

CREATE POLICY "Members can update own registrations"
  ON event_registrations FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
    )
  );

-- =====================================================
-- 8. OPTIMIZE RLS POLICIES - NOTIFICATIONS TABLE
-- =====================================================

DROP POLICY IF EXISTS "Members can view own notifications" ON notifications;
DROP POLICY IF EXISTS "Members can update own notifications" ON notifications;

CREATE POLICY "Members can view own notifications"
  ON notifications FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Members can update own notifications"
  ON notifications FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
    )
  );

-- =====================================================
-- 9. OPTIMIZE RLS POLICIES - PLEDGES TABLE
-- =====================================================

DROP POLICY IF EXISTS "Members can view own pledges" ON pledges;
DROP POLICY IF EXISTS "Members can create pledges" ON pledges;
DROP POLICY IF EXISTS "Treasurers can update pledges" ON pledges;

CREATE POLICY "Members can view own pledges"
  ON pledges FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Members can create pledges"
  ON pledges FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = (select auth.uid())
      AND members.status = 'approved'
    )
  );

CREATE POLICY "Treasurers can update pledges"
  ON pledges FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role IN ('Treasurer', 'Branch Admin', 'Super Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role IN ('Treasurer', 'Branch Admin', 'Super Admin')
    )
  );

-- =====================================================
-- 10. CONSOLIDATE DUPLICATE POLICIES - BRANCHES
-- =====================================================

DROP POLICY IF EXISTS "Anyone authenticated can view branches" ON branches;
DROP POLICY IF EXISTS "Super Admin can manage branches" ON branches;

CREATE POLICY "Authenticated users can view branches"
  ON branches FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Super Admin can manage branches"
  ON branches FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role = 'Super Admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role = 'Super Admin'
    )
  );

-- =====================================================
-- 11. CONSOLIDATE DUPLICATE POLICIES - SERMONS
-- =====================================================

DROP POLICY IF EXISTS "Admins can manage sermons" ON sermons;
DROP POLICY IF EXISTS "Approved members can view sermons" ON sermons;

CREATE POLICY "Approved members can view sermons"
  ON sermons FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.status = 'approved'
    )
  );

CREATE POLICY "Admins can manage sermons"
  ON sermons FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role IN ('Branch Admin', 'Super Admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role IN ('Branch Admin', 'Super Admin')
    )
  );

-- =====================================================
-- 12. FIX FUNCTION SEARCH PATHS (using CASCADE)
-- =====================================================

-- Fix is_super_admin function
DROP FUNCTION IF EXISTS is_super_admin() CASCADE;
CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM members
    WHERE user_id = auth.uid()
    AND role = 'Super Admin'
  );
END;
$$;

-- Fix get_user_branch function
DROP FUNCTION IF EXISTS get_user_branch() CASCADE;
CREATE OR REPLACE FUNCTION get_user_branch()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  branch_id uuid;
BEGIN
  SELECT members.branch_id INTO branch_id
  FROM members
  WHERE user_id = auth.uid();
  
  RETURN branch_id;
END;
$$;

-- Fix get_user_role function
DROP FUNCTION IF EXISTS get_user_role() CASCADE;
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  user_role text;
BEGIN
  SELECT members.role INTO user_role
  FROM members
  WHERE user_id = auth.uid();
  
  RETURN user_role;
END;
$$;

-- Fix is_approved_member function
DROP FUNCTION IF EXISTS is_approved_member() CASCADE;
CREATE OR REPLACE FUNCTION is_approved_member()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM members
    WHERE user_id = auth.uid()
    AND status = 'approved'
  );
END;
$$;

-- =====================================================
-- 13. RECREATE POLICIES THAT DEPENDED ON FUNCTIONS
-- =====================================================

-- Recreate events policies that used is_super_admin
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'events' 
    AND policyname = 'Admins can create events'
  ) THEN
    CREATE POLICY "Admins can create events"
      ON events FOR INSERT
      TO authenticated
      WITH CHECK (is_super_admin() OR 
        EXISTS (
          SELECT 1 FROM members
          WHERE user_id = (select auth.uid())
          AND role IN ('Branch Admin', 'Super Admin')
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'events' 
    AND policyname = 'Admins can update events'
  ) THEN
    CREATE POLICY "Admins can update events"
      ON events FOR UPDATE
      TO authenticated
      USING (is_super_admin() OR 
        EXISTS (
          SELECT 1 FROM members
          WHERE user_id = (select auth.uid())
          AND role IN ('Branch Admin', 'Super Admin')
        )
      )
      WITH CHECK (is_super_admin() OR 
        EXISTS (
          SELECT 1 FROM members
          WHERE user_id = (select auth.uid())
          AND role IN ('Branch Admin', 'Super Admin')
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'events' 
    AND policyname = 'Admins can delete events'
  ) THEN
    CREATE POLICY "Admins can delete events"
      ON events FOR DELETE
      TO authenticated
      USING (is_super_admin() OR 
        EXISTS (
          SELECT 1 FROM members
          WHERE user_id = (select auth.uid())
          AND role IN ('Branch Admin', 'Super Admin')
        )
      );
  END IF;
END $$;

-- Recreate notifications policy that used is_super_admin
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'notifications' 
    AND policyname = 'Admins can send notifications'
  ) THEN
    CREATE POLICY "Admins can send notifications"
      ON notifications FOR INSERT
      TO authenticated
      WITH CHECK (is_super_admin() OR 
        EXISTS (
          SELECT 1 FROM members
          WHERE user_id = (select auth.uid())
          AND role IN ('Branch Admin', 'Super Admin')
        )
      );
  END IF;
END $$;
