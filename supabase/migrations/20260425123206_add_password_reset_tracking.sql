/*
  # Add Password Reset Code Tracking

  1. Changes to `members` table
    - Add `password_reset_code` (text, nullable) - stores verification code for password reset
    - Add `password_reset_code_expires_at` (timestamp, nullable) - expiration time for reset code
    - Add `password_reset_method` (text, nullable) - tracks if reset is via 'email' or 'sms'
    - Add `has_set_password` (boolean, default false) - tracks if member has created their password

  2. Purpose
    - Allow admin to register members without passwords
    - Members can set their password using a verification code
    - Support both email and SMS verification methods
    - Track whether members have completed password setup

  3. Security
    - Reset codes expire after 24 hours
    - RLS policies remain unchanged (data is member-owned)
*/

DO $$
BEGIN
  -- Add password reset tracking columns if they don't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'members' AND column_name = 'password_reset_code'
  ) THEN
    ALTER TABLE members ADD COLUMN password_reset_code text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'members' AND column_name = 'password_reset_code_expires_at'
  ) THEN
    ALTER TABLE members ADD COLUMN password_reset_code_expires_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'members' AND column_name = 'password_reset_method'
  ) THEN
    ALTER TABLE members ADD COLUMN password_reset_method text CHECK (password_reset_method IN ('email', 'sms'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'members' AND column_name = 'has_set_password'
  ) THEN
    ALTER TABLE members ADD COLUMN has_set_password boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'members' AND column_name = 'phone_verified'
  ) THEN
    ALTER TABLE members ADD COLUMN phone_verified boolean DEFAULT false;
  END IF;
END $$;
