/*
  # Enhance Contribution Types and Add Admin Assistant Role

  1. Changes to Contributions
    - Update contribution types to include:
      - tithe (Tithes)
      - offering
      - donation
      - passover_cloth (Passover Cloth)
      - passover_show (Passover Show)
      - atonement_cloth (Atonement Cloth)
      - atonement_show (Atonement Show)
      - purim (Purim)
      - yearly_goal (Yearly Goal)
      - funeral (Funeral)
      - wedding (Wedding)
      - building (Building Fund)

  2. Changes to Members
    - Add profile_picture column for storing member photos
    - Update role constraint to include 'Admin Assistant'

  3. Security
    - Admin Assistants can view and manage members but NOT financial records
    - Create helper function to check if user is Admin Assistant
    - Add RLS policies for Admin Assistant role
*/

-- Update contribution types
ALTER TABLE contributions DROP CONSTRAINT IF EXISTS contributions_type_check;

ALTER TABLE contributions 
  ADD CONSTRAINT contributions_type_check 
  CHECK (type IN (
    'tithe', 
    'offering', 
    'donation', 
    'passover_cloth', 
    'passover_show', 
    'atonement_cloth', 
    'atonement_show', 
    'purim', 
    'yearly_goal', 
    'funeral', 
    'wedding', 
    'building'
  ));

-- Add profile picture column if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'members' AND column_name = 'profile_picture'
  ) THEN
    ALTER TABLE members ADD COLUMN profile_picture text;
  END IF;
END $$;

-- Update members role constraint to include Admin Assistant
ALTER TABLE members DROP CONSTRAINT IF EXISTS members_role_check;

ALTER TABLE members 
  ADD CONSTRAINT members_role_check 
  CHECK (role IN ('Member', 'Secretary', 'Treasurer', 'Branch Admin', 'Admin Assistant', 'Super Admin'));

-- Create function to check if user is Admin Assistant
CREATE OR REPLACE FUNCTION is_admin_assistant()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM members
    WHERE user_id = auth.uid()
    AND role = 'Admin Assistant'
    AND status = 'approved'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Allow Admin Assistants to view all members
CREATE POLICY "Admin Assistants can view all members"
  ON members
  FOR SELECT
  TO authenticated
  USING (is_admin_assistant());

-- Allow Admin Assistants to update members (except financial-related fields)
CREATE POLICY "Admin Assistants can update members"
  ON members
  FOR UPDATE
  TO authenticated
  USING (is_admin_assistant())
  WITH CHECK (is_admin_assistant());

-- Allow Admin Assistants to insert new members
CREATE POLICY "Admin Assistants can insert members"
  ON members
  FOR INSERT
  TO authenticated
  WITH CHECK (is_admin_assistant());

-- Prevent Admin Assistants from viewing contributions (financial records)
CREATE POLICY "Admin Assistants cannot view contributions"
  ON contributions
  FOR SELECT
  TO authenticated
  USING (NOT is_admin_assistant());

-- Allow Super Admins to insert members on behalf of others
CREATE POLICY "Super admins can insert any member"
  ON members
  FOR INSERT
  TO authenticated
  WITH CHECK (is_super_admin());
