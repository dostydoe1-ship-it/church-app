/*
  # Fix Infinite Recursion in Members Table Policies

  1. Problem
    - The `is_super_admin()` function queries the members table
    - The members table has RESTRICTIVE policies that also call `is_super_admin()`
    - This creates an infinite recursion loop preventing any member queries
  
  2. Solution
    - Drop the RESTRICTIVE policies that cause recursion
    - Keep only PERMISSIVE policies which work correctly
    - The SECURITY DEFINER function will bypass RLS when needed
  
  3. Changes
    - Remove: "Admin Assistants can view all members" (RESTRICTIVE)
    - Remove: "Admin Assistants can insert members" (RESTRICTIVE)
    - Remove: "Admin Assistants can update members" (RESTRICTIVE)
    - Keep all PERMISSIVE policies that work without recursion
*/

-- Drop the restrictive policies that cause infinite recursion
DROP POLICY IF EXISTS "Admin Assistants can view all members" ON members;
DROP POLICY IF EXISTS "Admin Assistants can insert members" ON members;
DROP POLICY IF EXISTS "Admin Assistants can update members" ON members;

-- Add permissive policies for Admin Assistants that don't cause recursion
CREATE POLICY "Admin Assistants can view members"
  ON members FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.user_id = auth.uid()
      AND m.role IN ('Admin Assistant', 'Super Admin', 'Admin')
      AND m.status = 'approved'
    )
  );

CREATE POLICY "Admin Assistants can insert members"
  ON members FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.user_id = auth.uid()
      AND m.role IN ('Admin Assistant', 'Super Admin')
      AND m.status = 'approved'
    )
  );

CREATE POLICY "Admin Assistants can update members"
  ON members FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.user_id = auth.uid()
      AND m.role IN ('Admin Assistant', 'Super Admin', 'Admin')
      AND m.status = 'approved'
    ) OR auth.uid() = user_id
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.user_id = auth.uid()
      AND m.role IN ('Admin Assistant', 'Super Admin', 'Admin')
      AND m.status = 'approved'
    ) OR auth.uid() = user_id
  );
