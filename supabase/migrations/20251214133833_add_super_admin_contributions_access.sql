/*
  # Add Super Admin Access to All Contributions

  1. Changes
    - Add policy for Super Admin to view all contributions
    - This allows Super Admin to access all members' financial records
  
  2. Security
    - Policy is restrictive: only approved Super Admins can view all contributions
    - Uses the existing get_user_role() function for role verification
*/

-- Add policy for Super Admin to view all contributions
CREATE POLICY "Super Admin can view all contributions"
  ON contributions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM get_user_role() r
      WHERE r.role = 'Super Admin'
        AND r.status = 'approved'
    )
  );
