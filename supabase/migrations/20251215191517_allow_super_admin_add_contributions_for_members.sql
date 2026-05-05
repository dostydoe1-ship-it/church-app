/*
  # Allow Super Admin to Add Contributions for Any Member

  1. Changes
    - Add INSERT policy for Super Admin to record contributions for any member
    - This enables Super Admin to add contributions on behalf of any member
  
  2. Security
    - Policy is restrictive: only approved Super Admins can insert contributions
    - Uses the existing get_user_role() function for role verification
    - Super Admin can record contributions for any member
*/

-- Add policy for Super Admin to insert contributions for any member
CREATE POLICY "Super Admin can add contributions for any member"
  ON contributions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM get_user_role() r
      WHERE r.role = 'Super Admin'
        AND r.status = 'approved'
    )
  );
