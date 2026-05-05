/*
  # Fix RLS Performance and Remove Unused Indexes

  1. Performance Improvements
    - Update branch_leaders RLS policy to use (select auth.uid()) instead of auth.uid()
    - This prevents re-evaluation of auth.uid() for each row, improving query performance
  
  2. Index Cleanup
    - Remove unused indexes from multiple tables to reduce storage overhead
    - Indexes can be re-added later if query patterns show they are needed
  
  3. Tables Affected
    - branch_leaders: Updated RLS policy
    - branch_leaders: Removed unused indexes
    - communications: Removed unused indexes
    - attendance: Removed unused indexes
    - contributions: Removed unused indexes
    - event_registrations: Removed unused indexes
    - events: Removed unused indexes
    - members: Removed unused indexes
    - pledges: Removed unused indexes
    - sermons: Removed unused indexes
    - tasks: Removed unused indexes
*/

-- Fix RLS policy on branch_leaders to improve performance
DROP POLICY IF EXISTS "Approved members can view branch leaders" ON branch_leaders;

CREATE POLICY "Approved members can view branch leaders"
  ON branch_leaders FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (select auth.uid())
      AND members.status = 'approved'
    )
  );

-- Drop unused indexes from branch_leaders
DROP INDEX IF EXISTS idx_branch_leaders_branch_id;
DROP INDEX IF EXISTS idx_branch_leaders_member_id;
DROP INDEX IF EXISTS idx_branch_leaders_is_public;

-- Drop unused indexes from communications
DROP INDEX IF EXISTS idx_communications_sent_by;
DROP INDEX IF EXISTS idx_communications_branch_id;
DROP INDEX IF EXISTS idx_communications_status;

-- Drop unused indexes from attendance
DROP INDEX IF EXISTS idx_attendance_recorded_by;
DROP INDEX IF EXISTS idx_attendance_branch_id;

-- Drop unused indexes from contributions
DROP INDEX IF EXISTS idx_contributions_recorded_by;
DROP INDEX IF EXISTS idx_contributions_verified_by;
DROP INDEX IF EXISTS idx_contributions_branch_id;

-- Drop unused indexes from event_registrations
DROP INDEX IF EXISTS idx_event_registrations_member_id;

-- Drop unused indexes from events
DROP INDEX IF EXISTS idx_events_created_by;
DROP INDEX IF EXISTS idx_events_branch_id;

-- Drop unused indexes from members
DROP INDEX IF EXISTS idx_members_approved_by;
DROP INDEX IF EXISTS idx_members_branch_id;

-- Drop unused indexes from pledges
DROP INDEX IF EXISTS idx_pledges_member_id;

-- Drop unused indexes from sermons
DROP INDEX IF EXISTS idx_sermons_uploaded_by;
DROP INDEX IF EXISTS idx_sermons_branch_id;

-- Drop unused indexes from tasks
DROP INDEX IF EXISTS idx_tasks_user_id;
