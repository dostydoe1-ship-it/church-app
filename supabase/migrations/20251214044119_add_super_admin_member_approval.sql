/*
  # Add Super Admin Member Approval

  1. Changes
    - Create helper function to check if user is super admin
    - Add RLS policy for super admins to view all members
    - Add RLS policy for super admins to update member status for approval

  2. Security
    - Super admins can view all members (including pending)
    - Super admins can approve/reject members by updating their status
    - Regular users can still only view and update their own profiles
*/

-- Create function to check if user is super admin
CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM members
    WHERE user_id = auth.uid()
    AND role = 'Super Admin'
    AND status = 'approved'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Allow super admins to view all members
CREATE POLICY "Super admins can view all members"
  ON members
  FOR SELECT
  TO authenticated
  USING (is_super_admin());

-- Allow super admins to update any member
CREATE POLICY "Super admins can update any member"
  ON members
  FOR UPDATE
  TO authenticated
  USING (is_super_admin())
  WITH CHECK (is_super_admin());
