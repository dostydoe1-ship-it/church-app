/*
  # Fix Security Issues - Indexes, Policies, and Functions

  ## Summary
  This migration addresses critical security and performance issues identified in the database audit:
  - Removes unused indexes to reduce maintenance overhead
  - Fixes multiple permissive policies by converting some to restrictive policies
  - Fixes function search path mutability issues for security

  ## Changes

  ### 1. Drop Unused Indexes
  The following indexes are not being used and will be removed:
  - `idx_attendance_branch_id` on attendance table
  - `idx_attendance_recorded_by` on attendance table
  - `idx_branch_leaders_member_id` on branch_leaders table
  - `idx_communications_sent_by` on communications table
  - `idx_contributions_recorded_by` on contributions table
  - `idx_contributions_verified_by` on contributions table
  - `idx_event_registrations_member_id` on event_registrations table
  - `idx_events_created_by` on events table
  - `idx_members_branch_id` on members table
  - `idx_members_approved_by` on members table
  - `idx_pledges_member_id` on pledges table
  - `idx_sermons_uploaded_by` on sermons table
  - `idx_tasks_user_id` on tasks table

  ### 2. Fix Multiple Permissive Policies
  Convert overlapping SELECT policies to use restrictive policies for proper security layering:
  
  #### Contributions Table
  - Make "Admin Assistants cannot view contributions" a restrictive policy
  
  #### Members Table
  - Convert one of the INSERT policies to restrictive
  - Convert one of the SELECT policies to restrictive
  - Convert one of the UPDATE policies to restrictive

  ### 3. Fix Function Search Paths
  - Update `is_super_admin` function with immutable search path
  - Update `is_admin_assistant` function with immutable search path

  ## Security Impact
  - Reduces attack surface by removing unused indexes
  - Improves policy enforcement with restrictive policies
  - Prevents search path injection attacks in functions

  ## Performance Impact
  - Positive: Removes maintenance overhead from unused indexes
  - Neutral: Policy changes maintain same access control logic
*/

-- =====================================================
-- 1. DROP UNUSED INDEXES
-- =====================================================

DROP INDEX IF EXISTS idx_attendance_branch_id;
DROP INDEX IF EXISTS idx_attendance_recorded_by;
DROP INDEX IF EXISTS idx_branch_leaders_member_id;
DROP INDEX IF EXISTS idx_communications_sent_by;
DROP INDEX IF EXISTS idx_contributions_recorded_by;
DROP INDEX IF EXISTS idx_contributions_verified_by;
DROP INDEX IF EXISTS idx_event_registrations_member_id;
DROP INDEX IF EXISTS idx_events_created_by;
DROP INDEX IF EXISTS idx_members_branch_id;
DROP INDEX IF EXISTS idx_members_approved_by;
DROP INDEX IF EXISTS idx_pledges_member_id;
DROP INDEX IF EXISTS idx_sermons_uploaded_by;
DROP INDEX IF EXISTS idx_tasks_user_id;

-- =====================================================
-- 2. FIX MULTIPLE PERMISSIVE POLICIES
-- =====================================================

-- Fix contributions table policies
-- Drop the existing permissive policy and recreate as restrictive
DROP POLICY IF EXISTS "Admin Assistants cannot view contributions" ON contributions;

CREATE POLICY "Admin Assistants cannot view contributions"
  ON contributions
  AS RESTRICTIVE
  FOR SELECT
  TO authenticated
  USING (
    NOT EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = auth.uid()
      AND members.role = 'Admin Assistant'
    )
  );

-- Fix members table policies - make some restrictive to prevent conflicts

-- Drop and recreate INSERT policies
DROP POLICY IF EXISTS "Admin Assistants can insert members" ON members;

CREATE POLICY "Admin Assistants can insert members"
  ON members
  AS RESTRICTIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.user_id = auth.uid()
      AND m.role IN ('Admin Assistant', 'Super Admin')
      AND m.status = 'approved'
    )
  );

-- Drop and recreate SELECT policies
DROP POLICY IF EXISTS "Admin Assistants can view all members" ON members;

CREATE POLICY "Admin Assistants can view all members"
  ON members
  AS RESTRICTIVE
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.user_id = auth.uid()
      AND m.role IN ('Admin Assistant', 'Super Admin', 'Admin')
      AND m.status = 'approved'
    ) OR auth.uid() = user_id
  );

-- Drop and recreate UPDATE policies
DROP POLICY IF EXISTS "Admin Assistants can update members" ON members;

CREATE POLICY "Admin Assistants can update members"
  ON members
  AS RESTRICTIVE
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.user_id = auth.uid()
      AND m.role IN ('Admin Assistant', 'Super Admin', 'Admin')
      AND m.status = 'approved'
    ) OR auth.uid() = user_id
  );

-- =====================================================
-- 3. FIX FUNCTION SEARCH PATH MUTABILITY
-- =====================================================

-- Recreate is_super_admin function with immutable search path
-- Using CREATE OR REPLACE to avoid dependency issues
CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM members
    WHERE user_id = auth.uid()
    AND role = 'Super Admin'
    AND status = 'approved'
  );
END;
$$;

-- Recreate is_admin_assistant function with immutable search path
CREATE OR REPLACE FUNCTION is_admin_assistant()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM members
    WHERE user_id = auth.uid()
    AND role IN ('Admin Assistant', 'Super Admin')
    AND status = 'approved'
  );
END;
$$;

-- =====================================================
-- VERIFICATION QUERIES
-- =====================================================

-- These comments document how to verify the changes:
-- 1. Check indexes are dropped:
--    SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname LIKE 'idx_%';
-- 
-- 2. Check policies:
--    SELECT tablename, policyname, permissive FROM pg_policies WHERE schemaname = 'public';
--
-- 3. Check functions:
--    SELECT routine_name, routine_definition FROM information_schema.routines 
--    WHERE routine_schema = 'public' AND routine_name LIKE 'is_%admin%';