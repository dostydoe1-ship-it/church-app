/*
  # Fix contributions DELETE policy infinite recursion

  ## Problem
  auth_user_role() queries the members table without SECURITY DEFINER,
  triggering RLS on members, which can recurse when checking contributions.

  ## Fix
  Drop the broken policy and replace it using the existing
  get_my_role_for_delete() SECURITY DEFINER function (created for members fix).
*/

DROP POLICY IF EXISTS "Branch scoped contributions delete" ON contributions;

CREATE POLICY "Admins can delete contributions"
  ON contributions FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM get_my_role_for_delete() AS me
      WHERE me.status = 'approved'
        AND (
          me.role = 'Super Admin'
          OR (me.role IN ('Branch Admin', 'Treasurer') AND me.branch_id = contributions.branch_id)
        )
    )
  );
