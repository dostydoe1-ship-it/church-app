/*
  # Allow admins to delete member records

  ## Summary
  Adds a DELETE RLS policy on the members table so that Super Admins can
  delete any member, and Branch Admins can delete members within their branch.

  ## Security
  - Super Admins: can delete any member
  - Branch Admins: can only delete members in their own branch
  - All other roles: cannot delete members
*/

CREATE POLICY "Admins can delete members"
  ON members FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members AS me
      WHERE me.user_id = auth.uid()
        AND me.status = 'approved'
        AND (
          me.role = 'Super Admin'
          OR (me.role = 'Branch Admin' AND me.branch_id = members.branch_id)
        )
    )
  );
