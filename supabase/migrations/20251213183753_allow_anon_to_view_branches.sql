/*
  # Allow Anonymous Users to View Branches

  1. Purpose
    - Allow unauthenticated users to view branches during registration
    - This is necessary for the registration form to display branch options
  
  2. Security
    - Add a SELECT policy for anon role on branches table
    - Branches are public information needed for registration
    - No sensitive data is exposed
*/

-- Allow anonymous users to view branches (needed for registration form)
CREATE POLICY "Anonymous users can view branches"
  ON branches FOR SELECT
  TO anon
  USING (true);
