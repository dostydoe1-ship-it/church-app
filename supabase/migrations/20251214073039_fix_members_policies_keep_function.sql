/*
  # Fix Members Table Policies Without Breaking Dependencies

  1. Problem
    - Recursive policies prevent users from accessing their records
    - is_super_admin() function is used by other tables, can't drop it
  
  2. Solution
    - Keep is_super_admin() function unchanged
    - Update only members table policies to be non-recursive
    - Use simple user_id checks for members table
  
  3. Changes
    - Remove all existing policies on members table
    - Create simple policies based on user_id only
    - No queries to members table in members policies
*/

-- Drop ALL existing policies on members table only
DROP POLICY IF EXISTS "Users can read own profile" ON members;
DROP POLICY IF EXISTS "Users can read own member profile" ON members;
DROP POLICY IF EXISTS "Users can insert own profile" ON members;
DROP POLICY IF EXISTS "Users can insert own member profile" ON members;
DROP POLICY IF EXISTS "Users can update own profile" ON members;
DROP POLICY IF EXISTS "Users can update own member profile" ON members;
DROP POLICY IF EXISTS "Super admins can view all members" ON members;
DROP POLICY IF EXISTS "Super admins can view all" ON members;
DROP POLICY IF EXISTS "Super admins can insert any member" ON members;
DROP POLICY IF EXISTS "Super admins can insert any" ON members;
DROP POLICY IF EXISTS "Super admins can update any member" ON members;
DROP POLICY IF EXISTS "Super admins can update any" ON members;
DROP POLICY IF EXISTS "Super admins can delete any" ON members;
DROP POLICY IF EXISTS "Admin Assistants can view members" ON members;
DROP POLICY IF EXISTS "Admin Assistants can insert members" ON members;
DROP POLICY IF EXISTS "Admin Assistants can update members" ON members;

-- Temporarily disable RLS to allow setup
ALTER TABLE members DISABLE ROW LEVEL SECURITY;

-- Re-enable RLS
ALTER TABLE members ENABLE ROW LEVEL SECURITY;

-- Create simple, non-recursive policies for members table
-- CRITICAL: These policies must NOT query the members table

-- Everyone can read their own member record (no recursion - direct uid check)
CREATE POLICY "members_select_own"
  ON members FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Everyone can insert their own member record (no recursion - direct uid check)
CREATE POLICY "members_insert_own"
  ON members FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Everyone can update their own member record (no recursion - direct uid check)
CREATE POLICY "members_update_own"
  ON members FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Allow service role to do everything (for is_super_admin function)
CREATE POLICY "members_service_role_all"
  ON members FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
