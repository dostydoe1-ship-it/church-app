/*
  # Restrict Branch Leaders Access to Approved Members

  1. Changes
    - Drop existing public and authenticated SELECT policies on branch_leaders
    - Add new policy that only allows approved members to view branch leaders
  
  2. Security
    - Only users who are approved members can view branch leaders
    - Super Admin policies remain unchanged for insert, update, and delete operations
*/

-- Drop existing SELECT policies
DROP POLICY IF EXISTS "Public can view public branch leaders" ON branch_leaders;
DROP POLICY IF EXISTS "Authenticated users can view all branch leaders" ON branch_leaders;

-- Create new policy: only approved members can view branch leaders
CREATE POLICY "Approved members can view branch leaders"
  ON branch_leaders FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = auth.uid()
      AND members.status = 'approved'
    )
  );
