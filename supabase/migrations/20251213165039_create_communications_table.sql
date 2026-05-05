/*
  # Create Communications Table

  1. New Tables
    - `communications`
      - `id` (uuid, primary key)
      - `sent_by` (uuid, references auth.users) - Who sent the message
      - `subject` (text) - Message subject
      - `message` (text) - Message content
      - `type` (text) - 'email' or 'sms'
      - `recipient_filter` (text) - Filter criteria (all, branch, role)
      - `branch_id` (uuid, nullable) - If filtered by branch
      - `role` (text, nullable) - If filtered by role
      - `recipient_count` (integer) - Number of recipients
      - `status` (text) - 'pending', 'sent', 'failed'
      - `sent_at` (timestamptz, nullable)
      - `created_at` (timestamptz)
  
  2. Security
    - Enable RLS on `communications` table
    - Add policy for Super Admin to manage communications
    - Add policy for authenticated users to view communications
*/

CREATE TABLE IF NOT EXISTS communications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sent_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  subject text NOT NULL,
  message text NOT NULL,
  type text NOT NULL CHECK (type = ANY (ARRAY['email'::text, 'sms'::text])),
  recipient_filter text NOT NULL DEFAULT 'all' CHECK (recipient_filter = ANY (ARRAY['all'::text, 'branch'::text, 'role'::text])),
  branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  role text,
  recipient_count integer DEFAULT 0,
  status text DEFAULT 'pending' CHECK (status = ANY (ARRAY['pending'::text, 'sent'::text, 'failed'::text])),
  sent_at timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE communications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super Admin can insert communications"
  ON communications FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = auth.uid()
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  );

CREATE POLICY "Super Admin can view all communications"
  ON communications FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members
      WHERE members.user_id = auth.uid()
      AND members.role = 'Super Admin'
      AND members.status = 'approved'
    )
  );

CREATE POLICY "Super Admin can update communications"
  ON communications FOR UPDATE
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

CREATE INDEX IF NOT EXISTS idx_communications_sent_by ON communications(sent_by);
CREATE INDEX IF NOT EXISTS idx_communications_branch_id ON communications(branch_id);
CREATE INDEX IF NOT EXISTS idx_communications_status ON communications(status);
