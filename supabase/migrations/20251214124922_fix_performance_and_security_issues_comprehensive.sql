/*
  # Comprehensive Security and Performance Fixes

  1. Performance Improvements
    - Add indexes for all unindexed foreign keys across tables
    - Indexes improve query performance for foreign key lookups and joins

  2. Auth RLS Optimization
    - Update policies to use `(select auth.uid())` instead of `auth.uid()`
    - This prevents re-evaluation of auth functions for each row
    - Significantly improves query performance at scale

  3. Function Security
    - Fix search_path mutability for helper functions
    - Set explicit search_path to prevent potential security issues

  Tables affected:
  - attendance, branch_leaders, communications, contributions
  - event_registrations, events, members, pledges, sermons, tasks

  Security Notes:
  - All changes maintain existing security model
  - Performance optimizations only, no permission changes
*/

-- =====================================================
-- PART 1: Add indexes for foreign keys
-- =====================================================

-- Attendance table indexes
CREATE INDEX IF NOT EXISTS idx_attendance_branch_id ON attendance(branch_id);
CREATE INDEX IF NOT EXISTS idx_attendance_recorded_by ON attendance(recorded_by);

-- Branch leaders table indexes
CREATE INDEX IF NOT EXISTS idx_branch_leaders_member_id ON branch_leaders(member_id);

-- Communications table indexes
CREATE INDEX IF NOT EXISTS idx_communications_sent_by ON communications(sent_by);

-- Contributions table indexes
CREATE INDEX IF NOT EXISTS idx_contributions_recorded_by ON contributions(recorded_by);
CREATE INDEX IF NOT EXISTS idx_contributions_verified_by ON contributions(verified_by);

-- Event registrations table indexes
CREATE INDEX IF NOT EXISTS idx_event_registrations_member_id ON event_registrations(member_id);

-- Events table indexes
CREATE INDEX IF NOT EXISTS idx_events_created_by ON events(created_by);

-- Members table indexes
CREATE INDEX IF NOT EXISTS idx_members_approved_by ON members(approved_by);
CREATE INDEX IF NOT EXISTS idx_members_branch_id ON members(branch_id);

-- Pledges table indexes
CREATE INDEX IF NOT EXISTS idx_pledges_member_id ON pledges(member_id);

-- Sermons table indexes
CREATE INDEX IF NOT EXISTS idx_sermons_uploaded_by ON sermons(uploaded_by);

-- Tasks table indexes
CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks(user_id);

-- =====================================================
-- PART 2: Fix Auth RLS Policies
-- =====================================================

-- Fix contributions policies
DROP POLICY IF EXISTS "Admin Assistants cannot view contributions" ON contributions;
CREATE POLICY "Admin Assistants cannot view contributions"
  ON contributions
  AS RESTRICTIVE
  FOR SELECT
  TO authenticated
  USING (
    NOT EXISTS (
      SELECT 1 
      FROM members 
      WHERE members.user_id = (SELECT auth.uid()) 
        AND members.role = 'Admin Assistant'
    )
  );

-- Fix members policies
DROP POLICY IF EXISTS "members_select_own" ON members;
CREATE POLICY "members_select_own"
  ON members
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "members_insert_own" ON members;
CREATE POLICY "members_insert_own"
  ON members
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "members_update_own" ON members;
CREATE POLICY "members_update_own"
  ON members
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- =====================================================
-- PART 3: Fix Function Search Paths
-- =====================================================

-- Fix get_user_role function
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TABLE(role text, status text, branch_id uuid)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT role, status, branch_id 
  FROM members 
  WHERE user_id = auth.uid() 
  LIMIT 1;
$$;

-- Fix get_current_user_member_id function
CREATE OR REPLACE FUNCTION get_current_user_member_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT id FROM members WHERE user_id = auth.uid() LIMIT 1;
$$;
