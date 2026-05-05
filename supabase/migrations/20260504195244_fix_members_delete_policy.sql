/*
  # Fix infinite recursion in members DELETE policy

  ## Problem
  The previous DELETE policy queried the members table directly (via a
  subquery and helper functions that also query members), which triggered
  RLS on members recursively, causing an infinite recursion error.

  ## Fix
  Drop the broken policy and replace it with one that uses a
  SECURITY DEFINER function. SECURITY DEFINER functions bypass RLS,
  breaking the recursion cycle.
*/

DROP POLICY IF EXISTS "Admins can delete members" ON members;

CREATE OR REPLACE FUNCTION get_my_role_for_delete()
RETURNS TABLE(role text, status text, branch_id uuid)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role, status, branch_id
  FROM members
  WHERE user_id = auth.uid()
  LIMIT 1;
$$;

CREATE POLICY "Admins can delete members"
  ON members FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM get_my_role_for_delete() AS me
      WHERE me.status = 'approved'
        AND (
          me.role = 'Super Admin'
          OR (me.role = 'Branch Admin' AND me.branch_id = members.branch_id)
        )
    )
  );
