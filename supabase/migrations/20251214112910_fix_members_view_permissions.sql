/*
  # Fix Members View Permissions for Admins

  1. Changes
    - Add policy for Super Admins to view all members
    - Add policy for Branch Admins to view members in their branch
    - Keep existing policy for users to view their own record

  2. Security
    - Super Admins can view all members
    - Branch Admins can view members in their branch only
    - Regular members can only view their own record
*/

-- Drop the restrictive select policy
DROP POLICY IF EXISTS "members_select_own" ON members;

-- Allow users to view their own record
CREATE POLICY "members_select_own"
  ON members FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Allow Super Admins to view all members
CREATE POLICY "members_select_super_admin"
  ON members FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.user_id = auth.uid()
      AND m.role = 'Super Admin'
      AND m.status = 'approved'
    )
  );

-- Allow Branch Admins to view members in their branch
CREATE POLICY "members_select_branch_admin"
  ON members FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.user_id = auth.uid()
      AND m.role IN ('Branch Admin', 'Admin Assistant')
      AND m.status = 'approved'
      AND m.branch_id = members.branch_id
    )
  );

-- Allow Super Admins to update member status and roles
DROP POLICY IF EXISTS "members_update_own" ON members;

CREATE POLICY "members_update_own"
  ON members FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "members_update_super_admin"
  ON members FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.user_id = auth.uid()
      AND m.role = 'Super Admin'
      AND m.status = 'approved'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.user_id = auth.uid()
      AND m.role = 'Super Admin'
      AND m.status = 'approved'
    )
  );
