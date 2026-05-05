/*
  # Fix Contributions Insert for All Members

  1. Changes
    - Create helper function to get current user's member ID
    - Update contributions INSERT policy to use the helper function
    - Simplify the policy logic to allow members to add their own contributions

  2. Security
    - Function uses SECURITY DEFINER to reliably get member_id
    - Policy ensures users can only insert contributions for themselves
*/

-- Drop existing INSERT policy
DROP POLICY IF EXISTS "Members can record contributions" ON contributions;

-- Create helper function to get current user's member ID
CREATE OR REPLACE FUNCTION get_current_user_member_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT id FROM members WHERE user_id = auth.uid() LIMIT 1;
$$;

-- Create new INSERT policy using the helper function
CREATE POLICY "Members can record own contributions"
  ON contributions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    member_id = get_current_user_member_id()
  );
