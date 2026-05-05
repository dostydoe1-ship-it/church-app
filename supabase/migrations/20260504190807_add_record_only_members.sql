/*
  # Support record-only members (no login account)

  ## Summary
  Allows admins to register members who are computer-illiterate or
  otherwise don't need a login account. These members exist purely for
  record-keeping (attendance, contributions, etc.).

  ## Changes

  ### members table
  - `user_id`: changed from NOT NULL to nullable
    - NULL means the member has no Supabase auth account (record-only)
  - `record_only`: new boolean column, DEFAULT false
    - TRUE indicates the member was registered without a login account

  ## Notes
  - Existing members are unaffected (their user_id remains set)
  - RLS policies still work: authenticated users can still manage
    record-only members via admin policies
*/

ALTER TABLE members ALTER COLUMN user_id DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'members' AND column_name = 'record_only'
  ) THEN
    ALTER TABLE members ADD COLUMN record_only boolean NOT NULL DEFAULT false;
  END IF;
END $$;
