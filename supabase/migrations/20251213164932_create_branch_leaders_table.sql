/*
  # Create Branch Leaders Table

  1. New Tables
    - `branch_leaders`
      - `id` (uuid, primary key)
      - `branch_id` (uuid, references branches)
      - `member_id` (uuid, references members)
      - `title` (text) - e.g., Branch Leader, Pastor, Elder
      - `description` (text, nullable) - Brief bio or description
      - `photo_url` (text, nullable) - Profile photo URL
      - `phone` (text, nullable) - Contact phone number
      - `email` (text, nullable) - Contact email
      - `is_public` (boolean) - Whether to show on public page
      - `display_order` (integer) - Order to display leaders
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
  
  2. Security
    - Enable RLS on `branch_leaders` table
    - Add policy for public to view public leaders
    - Add policy for authenticated users to view all leaders
    - Add policy for Super Admin to manage leaders
*/

CREATE TABLE IF NOT EXISTS branch_leaders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES branches(id) ON DELETE CASCADE,
  member_id uuid REFERENCES members(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  photo_url text,
  phone text,
  email text,
  is_public boolean DEFAULT false,
  display_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE branch_leaders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view public branch leaders"
  ON branch_leaders FOR SELECT
  USING (is_public = true);

CREATE POLICY "Authenticated users can view all branch leaders"
  ON branch_leaders FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Super Admin can insert branch leaders"
  ON branch_leaders FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = auth.uid()
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  );

CREATE POLICY "Super Admin can update branch leaders"
  ON branch_leaders FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = auth.uid()
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = auth.uid()
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  );

CREATE POLICY "Super Admin can delete branch leaders"
  ON branch_leaders FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = auth.uid()
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  );

CREATE INDEX IF NOT EXISTS idx_branch_leaders_branch_id ON branch_leaders(branch_id);
CREATE INDEX IF NOT EXISTS idx_branch_leaders_member_id ON branch_leaders(member_id);
CREATE INDEX IF NOT EXISTS idx_branch_leaders_is_public ON branch_leaders(is_public);
