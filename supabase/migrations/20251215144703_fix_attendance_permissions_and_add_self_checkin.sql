/*
  # Fix Attendance Permissions and Add Self Check-in Workflow

  ## Overview
  This migration fixes attendance marking permissions and adds a professional
  self-check-in workflow with admin approval.

  ## 1. Attendance Permission Fixes
  - Add policies for Super Admin, Branch Admin, and Secretary to mark attendance
  - Add policies to view all attendance records within their branch
  - Maintain existing member self-check-in capability

  ## 2. New Self Check-in Table
  - `self_check_ins` table for member self-check-in requests
    - `id` (uuid, primary key)
    - `member_id` (uuid, foreign key to members)
    - `service_date` (date)
    - `service_type` (text: Sabbath, Midweek, Special)
    - `check_in_time` (timestamp)
    - `status` (text: pending, approved, rejected)
    - `approved_by` (uuid, foreign key to auth.users)
    - `approved_at` (timestamp)
    - `rejection_reason` (text, optional)
    - `notes` (text, optional)
    - `created_at` (timestamp)

  ## 3. Security
  - RLS enabled on self_check_ins table
  - Members can insert their own check-in requests
  - Members can view their own check-in requests
  - Admins can view and approve/reject check-in requests
  - Approved check-ins automatically create attendance records via trigger

  ## 4. Performance
  - Indexes on foreign keys and frequently queried columns
  - Optimized RLS policies with auth.uid() caching
*/

-- =====================================================
-- PART 1: Fix Attendance RLS Policies
-- =====================================================

-- Drop existing restrictive policies that prevent admin marking
DROP POLICY IF EXISTS "Members can check in" ON attendance;
DROP POLICY IF EXISTS "Members can view own attendance" ON attendance;

-- Allow members to check themselves in
CREATE POLICY "attendance_insert_self"
  ON attendance
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = attendance.member_id
      AND members.user_id = (SELECT auth.uid())
      AND members.status = 'approved'
    )
  );

-- Allow admins to insert attendance for any member in their branch
CREATE POLICY "attendance_insert_admin"
  ON attendance
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members admin
      WHERE admin.user_id = (SELECT auth.uid())
      AND admin.role IN ('Super Admin', 'Branch Admin', 'Secretary')
      AND admin.status = 'approved'
      AND (
        admin.role = 'Super Admin'
        OR admin.branch_id = attendance.branch_id
      )
    )
  );

-- Allow members to view their own attendance
CREATE POLICY "attendance_select_own"
  ON attendance
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = attendance.member_id
      AND members.user_id = (SELECT auth.uid())
    )
  );

-- Allow admins to view attendance in their branch
CREATE POLICY "attendance_select_admin"
  ON attendance
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members admin
      WHERE admin.user_id = (SELECT auth.uid())
      AND admin.role IN ('Super Admin', 'Branch Admin', 'Secretary')
      AND admin.status = 'approved'
      AND (
        admin.role = 'Super Admin'
        OR admin.branch_id = attendance.branch_id
      )
    )
  );

-- Allow admins to update attendance records
CREATE POLICY "attendance_update_admin"
  ON attendance
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members admin
      WHERE admin.user_id = (SELECT auth.uid())
      AND admin.role IN ('Super Admin', 'Branch Admin', 'Secretary')
      AND admin.status = 'approved'
      AND (
        admin.role = 'Super Admin'
        OR admin.branch_id = attendance.branch_id
      )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members admin
      WHERE admin.user_id = (SELECT auth.uid())
      AND admin.role IN ('Super Admin', 'Branch Admin', 'Secretary')
      AND admin.status = 'approved'
      AND (
        admin.role = 'Super Admin'
        OR admin.branch_id = attendance.branch_id
      )
    )
  );

-- Allow Super Admin to delete attendance records
CREATE POLICY "attendance_delete_super_admin"
  ON attendance
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = (SELECT auth.uid())
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  );

-- =====================================================
-- PART 2: Create Self Check-in Table
-- =====================================================

CREATE TABLE IF NOT EXISTS self_check_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  service_date date NOT NULL DEFAULT CURRENT_DATE,
  service_type text NOT NULL CHECK (service_type IN ('Sabbath', 'Midweek', 'Special')),
  check_in_time timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  rejection_reason text,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE self_check_ins ENABLE ROW LEVEL SECURITY;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_self_check_ins_member_id ON self_check_ins(member_id);
CREATE INDEX IF NOT EXISTS idx_self_check_ins_status ON self_check_ins(status);
CREATE INDEX IF NOT EXISTS idx_self_check_ins_service_date ON self_check_ins(service_date);
CREATE INDEX IF NOT EXISTS idx_self_check_ins_approved_by ON self_check_ins(approved_by);

-- =====================================================
-- PART 3: Self Check-in RLS Policies
-- =====================================================

-- Members can insert their own check-in requests
CREATE POLICY "self_check_ins_insert_own"
  ON self_check_ins
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = self_check_ins.member_id
      AND members.user_id = (SELECT auth.uid())
      AND members.status = 'approved'
    )
  );

-- Members can view their own check-in requests
CREATE POLICY "self_check_ins_select_own"
  ON self_check_ins
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = self_check_ins.member_id
      AND members.user_id = (SELECT auth.uid())
    )
  );

-- Admins can view check-in requests in their branch
CREATE POLICY "self_check_ins_select_admin"
  ON self_check_ins
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members admin
      JOIN members requester ON requester.id = self_check_ins.member_id
      WHERE admin.user_id = (SELECT auth.uid())
      AND admin.role IN ('Super Admin', 'Branch Admin', 'Secretary')
      AND admin.status = 'approved'
      AND (
        admin.role = 'Super Admin'
        OR admin.branch_id = requester.branch_id
      )
    )
  );

-- Admins can update check-in requests (approve/reject)
CREATE POLICY "self_check_ins_update_admin"
  ON self_check_ins
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members admin
      JOIN members requester ON requester.id = self_check_ins.member_id
      WHERE admin.user_id = (SELECT auth.uid())
      AND admin.role IN ('Super Admin', 'Branch Admin', 'Secretary')
      AND admin.status = 'approved'
      AND (
        admin.role = 'Super Admin'
        OR admin.branch_id = requester.branch_id
      )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members admin
      JOIN members requester ON requester.id = self_check_ins.member_id
      WHERE admin.user_id = (SELECT auth.uid())
      AND admin.role IN ('Super Admin', 'Branch Admin', 'Secretary')
      AND admin.status = 'approved'
      AND (
        admin.role = 'Super Admin'
        OR admin.branch_id = requester.branch_id
      )
    )
  );

-- =====================================================
-- PART 4: Trigger to Create Attendance from Approved Check-ins
-- =====================================================

-- Function to create attendance record when check-in is approved
CREATE OR REPLACE FUNCTION create_attendance_from_checkin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only create attendance if status changed to 'approved'
  IF NEW.status = 'approved' AND (OLD.status IS NULL OR OLD.status != 'approved') THEN
    -- Get member's branch_id
    INSERT INTO attendance (
      member_id,
      branch_id,
      service_date,
      service_type,
      status,
      check_in_time,
      recorded_by,
      notes
    )
    SELECT
      NEW.member_id,
      m.branch_id,
      NEW.service_date,
      NEW.service_type,
      'present',
      NEW.check_in_time,
      NEW.approved_by,
      COALESCE(NEW.notes, 'Self check-in approved')
    FROM members m
    WHERE m.id = NEW.member_id;
    
    -- Update approval timestamp
    NEW.approved_at = now();
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger
DROP TRIGGER IF EXISTS trigger_create_attendance_from_checkin ON self_check_ins;
CREATE TRIGGER trigger_create_attendance_from_checkin
  BEFORE UPDATE ON self_check_ins
  FOR EACH ROW
  EXECUTE FUNCTION create_attendance_from_checkin();

-- =====================================================
-- PART 5: Helper Function
-- =====================================================

-- Function to get pending check-in count for admins
CREATE OR REPLACE FUNCTION get_pending_checkins_count(admin_user_id uuid)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT COUNT(*)::integer
  FROM self_check_ins sci
  JOIN members requester ON requester.id = sci.member_id
  JOIN members admin ON admin.user_id = admin_user_id
  WHERE sci.status = 'pending'
  AND admin.status = 'approved'
  AND admin.role IN ('Super Admin', 'Branch Admin', 'Secretary')
  AND (
    admin.role = 'Super Admin'
    OR admin.branch_id = requester.branch_id
  );
$$;
