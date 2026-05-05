/*
  # Create church attendance management schema

  1. New Tables
    - `members`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `name` (text)
      - `email` (text)
      - `phone` (text, optional)
      - `joined_date` (timestamp)
      - `created_at` (timestamp)
    
    - `attendance`
      - `id` (uuid, primary key)
      - `member_id` (uuid, foreign key to members)
      - `check_in_time` (timestamp)
      - `check_out_time` (timestamp, optional)
      - `date` (date)
      - `created_at` (timestamp)
    
    - `contributions`
      - `id` (uuid, primary key)
      - `member_id` (uuid, foreign key to members)
      - `amount` (decimal)
      - `type` (text: tithe, offering, donation)
      - `date` (date)
      - `notes` (text, optional)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on all tables
    - Add policies for member check-in and data access
*/

CREATE TABLE IF NOT EXISTS members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  joined_date date DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  check_in_time timestamptz NOT NULL,
  check_out_time timestamptz,
  date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  amount decimal(10, 2) NOT NULL,
  type text NOT NULL CHECK (type IN ('tithe', 'offering', 'donation', 'funeral', 'building', 'passover', 'yearly_goal', 'wedding')),
  date date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE contributions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own member profile"
  ON members FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own member profile"
  ON members FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own member profile"
  ON members FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members can check in"
  ON attendance FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = auth.uid()
    )
  );

CREATE POLICY "Members can view own attendance"
  ON attendance FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = auth.uid()
    )
  );

CREATE POLICY "Members can record contributions"
  ON contributions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = auth.uid()
    )
  );

CREATE POLICY "Members can view own contributions"
  ON contributions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = member_id
      AND members.user_id = auth.uid()
    )
  );

CREATE INDEX IF NOT EXISTS members_user_id_idx ON members(user_id);
CREATE INDEX IF NOT EXISTS attendance_member_id_idx ON attendance(member_id);
CREATE INDEX IF NOT EXISTS attendance_date_idx ON attendance(date);
CREATE INDEX IF NOT EXISTS contributions_member_id_idx ON contributions(member_id);
CREATE INDEX IF NOT EXISTS contributions_date_idx ON contributions(date);
