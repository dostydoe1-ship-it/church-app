/*
  # Allow admins to delete contributions

  Adds a DELETE RLS policy on the contributions table so that:
  - Super Admin can delete any contribution
  - Branch Admin and Treasurer can delete contributions within their own branch
*/

DROP POLICY IF EXISTS "Branch scoped contributions delete" ON contributions;

CREATE POLICY "Branch scoped contributions delete"
  ON contributions FOR DELETE
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() IN ('Branch Admin', 'Treasurer')
      AND branch_id = auth_user_branch_id()
    )
  );
