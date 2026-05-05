/*
  # Fix Performance and Security Issues

  1. Performance Improvements
    - Add missing indexes for foreign keys to improve query performance
    - Optimize RLS policies by using (select auth.uid()) pattern
  
  2. Indexes Added
    - `attendance.recorded_by`
    - `contributions.recorded_by`
    - `contributions.verified_by`
    - `event_registrations.member_id`
    - `events.created_by`
    - `members.approved_by`
    - `pledges.member_id`
    - `sermons.uploaded_by`
  
  3. RLS Policy Optimization
    - Optimize all branch_leaders policies
    - Optimize all communications policies
    - Use (select auth.uid()) pattern to prevent re-evaluation per row
*/

-- Add missing indexes for foreign keys
CREATE INDEX IF NOT EXISTS idx_attendance_recorded_by ON attendance(recorded_by);
CREATE INDEX IF NOT EXISTS idx_contributions_recorded_by ON contributions(recorded_by);
CREATE INDEX IF NOT EXISTS idx_contributions_verified_by ON contributions(verified_by);
CREATE INDEX IF NOT EXISTS idx_event_registrations_member_id ON event_registrations(member_id);
CREATE INDEX IF NOT EXISTS idx_events_created_by ON events(created_by);
CREATE INDEX IF NOT EXISTS idx_members_approved_by ON members(approved_by);
CREATE INDEX IF NOT EXISTS idx_pledges_member_id ON pledges(member_id);
CREATE INDEX IF NOT EXISTS idx_sermons_uploaded_by ON sermons(uploaded_by);

-- Optimize branch_leaders RLS policies
DROP POLICY IF EXISTS "Super Admin can insert branch leaders" ON branch_leaders;
DROP POLICY IF EXISTS "Super Admin can update branch leaders" ON branch_leaders;
DROP POLICY IF EXISTS "Super Admin can delete branch leaders" ON branch_leaders;

CREATE POLICY "Super Admin can insert branch leaders"
  ON branch_leaders FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  );

CREATE POLICY "Super Admin can update branch leaders"
  ON branch_leaders FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  );

CREATE POLICY "Super Admin can delete branch leaders"
  ON branch_leaders FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  );

-- Optimize communications RLS policies
DROP POLICY IF EXISTS "Super Admin can insert communications" ON communications;
DROP POLICY IF EXISTS "Super Admin can view all communications" ON communications;
DROP POLICY IF EXISTS "Super Admin can update communications" ON communications;

CREATE POLICY "Super Admin can insert communications"
  ON communications FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  );

CREATE POLICY "Super Admin can view all communications"
  ON communications FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  );

CREATE POLICY "Super Admin can update communications"
  ON communications FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  );
