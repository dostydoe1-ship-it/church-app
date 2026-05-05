/*
  # Fix Infinite Recursion in Members Policies (v3)

  1. Problem
    - The members_select_super_admin and members_select_branch_admin policies cause infinite recursion
    - They query the members table to check roles, which triggers the same policies again
    - This prevents users from logging in and viewing their profiles

  2. Solution
    - Drop and recreate the get_user_role() function with correct return type
    - Update the policies to use this function instead of querying members directly
    - This breaks the recursion cycle while maintaining security
    
  3. Changes
    - Drop existing problematic policies
    - Drop and recreate get_user_role() function with SECURITY DEFINER
    - Recreate policies using the new function
*/

-- Drop existing policies that cause recursion
DROP POLICY IF EXISTS "members_select_super_admin" ON members;
DROP POLICY IF EXISTS "members_select_branch_admin" ON members;
DROP POLICY IF EXISTS "members_update_super_admin" ON members;

-- Drop existing function
DROP FUNCTION IF EXISTS get_user_role();

-- Create a security definer function to get user role without triggering RLS
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TABLE (role text, status text, branch_id uuid)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT role, status, branch_id
  FROM members
  WHERE user_id = auth.uid()
  LIMIT 1;
$$;

-- Recreate Super Admin SELECT policy using the function
CREATE POLICY "members_select_super_admin"
  ON members
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM get_user_role()
      WHERE role = 'Super Admin' AND status = 'approved'
    )
  );

-- Recreate Branch Admin SELECT policy using the function
CREATE POLICY "members_select_branch_admin"
  ON members
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM get_user_role() r
      WHERE r.role IN ('Branch Admin', 'Admin Assistant')
        AND r.status = 'approved'
        AND r.branch_id = members.branch_id
    )
  );

-- Recreate Super Admin UPDATE policy using the function
CREATE POLICY "members_update_super_admin"
  ON members
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM get_user_role()
      WHERE role = 'Super Admin' AND status = 'approved'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM get_user_role()
      WHERE role = 'Super Admin' AND status = 'approved'
    )
  );
