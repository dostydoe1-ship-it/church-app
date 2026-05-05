/*
  # Fix Remaining Security and Performance Issues

  ## 1. Add Missing Foreign Key Indexes
  Adding indexes for foreign key columns on branch_id and user_id:
    - attendance.branch_id
    - contributions.branch_id
    - events.branch_id
    - members.branch_id
    - sermons.branch_id
    - tasks.user_id

  ## 2. Remove Unused Foreign Key Indexes
  These indexes were created for foreign keys but are not being used in queries.
  Since they add overhead without benefit, we'll remove them:
    - idx_attendance_recorded_by
    - idx_contributions_recorded_by
    - idx_contributions_verified_by
    - idx_event_registrations_member_id
    - idx_events_created_by
    - idx_members_approved_by
    - idx_pledges_member_id
    - idx_sermons_uploaded_by

  ## 3. Fix Multiple Permissive Policies
  Consolidating overlapping SELECT policies:
    - branches: Merge SELECT policies into single policy
    - sermons: Merge SELECT policies into single policy

  ## Notes
  - Auth DB Connection Strategy and Leaked Password Protection must be 
    configured in Supabase dashboard settings, not via migrations
*/

-- =====================================================
-- 1. ADD MISSING FOREIGN KEY INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_attendance_branch_id ON attendance(branch_id);
CREATE INDEX IF NOT EXISTS idx_contributions_branch_id ON contributions(branch_id);
CREATE INDEX IF NOT EXISTS idx_events_branch_id ON events(branch_id);
CREATE INDEX IF NOT EXISTS idx_members_branch_id ON members(branch_id);
CREATE INDEX IF NOT EXISTS idx_sermons_branch_id ON sermons(branch_id);
CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks(user_id);

-- =====================================================
-- 2. REMOVE UNUSED FOREIGN KEY INDEXES
-- =====================================================

DROP INDEX IF EXISTS idx_attendance_recorded_by;
DROP INDEX IF EXISTS idx_contributions_recorded_by;
DROP INDEX IF EXISTS idx_contributions_verified_by;
DROP INDEX IF EXISTS idx_event_registrations_member_id;
DROP INDEX IF EXISTS idx_events_created_by;
DROP INDEX IF EXISTS idx_members_approved_by;
DROP INDEX IF EXISTS idx_pledges_member_id;
DROP INDEX IF EXISTS idx_sermons_uploaded_by;

-- =====================================================
-- 3. FIX MULTIPLE PERMISSIVE POLICIES - BRANCHES
-- =====================================================

-- Drop existing SELECT policies
DROP POLICY IF EXISTS "Authenticated users can view branches" ON branches;
DROP POLICY IF EXISTS "Super Admin can manage branches" ON branches;

-- Create single SELECT policy
CREATE POLICY "Authenticated users can view branches"
  ON branches FOR SELECT
  TO authenticated
  USING (true);

-- Create separate policy for INSERT/UPDATE/DELETE
CREATE POLICY "Super Admin can insert branches"
  ON branches FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role = 'Super Admin'
    )
  );

CREATE POLICY "Super Admin can update branches"
  ON branches FOR UPDATE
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

CREATE POLICY "Super Admin can delete branches"
  ON branches FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role = 'Super Admin'
    )
  );

-- =====================================================
-- 4. FIX MULTIPLE PERMISSIVE POLICIES - SERMONS
-- =====================================================

-- Drop existing SELECT policies
DROP POLICY IF EXISTS "Approved members can view sermons" ON sermons;
DROP POLICY IF EXISTS "Admins can manage sermons" ON sermons;

-- Create single SELECT policy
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

-- Create separate policies for INSERT/UPDATE/DELETE
CREATE POLICY "Admins can insert sermons"
  ON sermons FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role IN ('Branch Admin', 'Super Admin')
    )
  );

CREATE POLICY "Admins can update sermons"
  ON sermons FOR UPDATE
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

CREATE POLICY "Admins can delete sermons"
  ON sermons FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role IN ('Branch Admin', 'Super Admin')
    )
  );
