/*
  # Branch Isolation RLS Policies

  ## Purpose
  Enforce branch-level data isolation so every role (except Super Admin) can only
  read and write data belonging to their own branch.

  ## Changes
  1. Scalar helper functions `auth_user_role()` and `auth_user_branch_id()` —
     return single values from the calling user's member record (SECURITY DEFINER,
     STABLE so Postgres can cache them per query).
  2. New branch-scoped SELECT / INSERT / UPDATE / DELETE policies on:
     members, attendance, contributions, events, sermons.
  3. Super Admin bypasses all branch filters.
  4. Existing over-broad admin policies are dropped first.

  ## Notes
  - The existing `get_user_role()` RETURNS TABLE function cannot be used in policy
    USING / WITH CHECK expressions (Postgres restriction). These new scalar
    functions work around that.
*/

-- ─────────────────────────────────────────────────────────────────────────────
-- Scalar helper functions
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION auth_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role::text FROM members WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION auth_user_branch_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT branch_id FROM members WHERE user_id = auth.uid() LIMIT 1;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- MEMBERS TABLE
-- ─────────────────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "Admin assistants can view all members" ON members;
DROP POLICY IF EXISTS "Admin assistants can insert members" ON members;
DROP POLICY IF EXISTS "Admin assistants can update members" ON members;
DROP POLICY IF EXISTS "Super admins can view all members" ON members;
DROP POLICY IF EXISTS "Super admins can insert members" ON members;
DROP POLICY IF EXISTS "Super admins can update members" ON members;
DROP POLICY IF EXISTS "Admins can manage members" ON members;
DROP POLICY IF EXISTS "Branch scoped members select" ON members;
DROP POLICY IF EXISTS "Branch scoped members insert" ON members;
DROP POLICY IF EXISTS "Branch scoped members update" ON members;

CREATE POLICY "Branch scoped members select"
  ON members FOR SELECT
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR user_id = auth.uid()
    OR (
      auth_user_role() IN ('Branch Admin','Admin Assistant','Secretary','Treasurer')
      AND branch_id = auth_user_branch_id()
    )
  );

CREATE POLICY "Branch scoped members insert"
  ON members FOR INSERT
  TO authenticated
  WITH CHECK (
    auth_user_role() = 'Super Admin'
    OR user_id = auth.uid()
    OR (
      auth_user_role() IN ('Branch Admin','Admin Assistant')
      AND branch_id = auth_user_branch_id()
    )
  );

CREATE POLICY "Branch scoped members update"
  ON members FOR UPDATE
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR user_id = auth.uid()
    OR (
      auth_user_role() IN ('Branch Admin','Admin Assistant')
      AND branch_id = auth_user_branch_id()
    )
  )
  WITH CHECK (
    auth_user_role() = 'Super Admin'
    OR user_id = auth.uid()
    OR (
      auth_user_role() IN ('Branch Admin','Admin Assistant')
      AND branch_id = auth_user_branch_id()
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- ATTENDANCE TABLE
-- ─────────────────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "Admins can view all attendance" ON attendance;
DROP POLICY IF EXISTS "Branch scoped attendance select" ON attendance;
DROP POLICY IF EXISTS "Branch scoped attendance insert" ON attendance;
DROP POLICY IF EXISTS "Branch scoped attendance update" ON attendance;

CREATE POLICY "Branch scoped attendance select"
  ON attendance FOR SELECT
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR EXISTS (
      SELECT 1 FROM members m
      WHERE m.id = attendance.member_id AND m.user_id = auth.uid()
    )
    OR (
      auth_user_role() IN ('Branch Admin','Admin Assistant','Secretary','Treasurer')
      AND branch_id = auth_user_branch_id()
    )
  );

CREATE POLICY "Branch scoped attendance insert"
  ON attendance FOR INSERT
  TO authenticated
  WITH CHECK (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() IN ('Branch Admin','Admin Assistant','Secretary','Treasurer')
      AND branch_id = auth_user_branch_id()
    )
    OR EXISTS (
      SELECT 1 FROM members m
      WHERE m.id = member_id AND m.user_id = auth.uid()
    )
  );

CREATE POLICY "Branch scoped attendance update"
  ON attendance FOR UPDATE
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() IN ('Branch Admin','Admin Assistant','Secretary','Treasurer')
      AND branch_id = auth_user_branch_id()
    )
  )
  WITH CHECK (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() IN ('Branch Admin','Admin Assistant','Secretary','Treasurer')
      AND branch_id = auth_user_branch_id()
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- CONTRIBUTIONS TABLE
-- ─────────────────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "Admins can view all contributions" ON contributions;
DROP POLICY IF EXISTS "Super admins can view all contributions" ON contributions;
DROP POLICY IF EXISTS "Branch scoped contributions select" ON contributions;
DROP POLICY IF EXISTS "Branch scoped contributions insert" ON contributions;
DROP POLICY IF EXISTS "Branch scoped contributions update" ON contributions;

CREATE POLICY "Branch scoped contributions select"
  ON contributions FOR SELECT
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR EXISTS (
      SELECT 1 FROM members m
      WHERE m.id = contributions.member_id AND m.user_id = auth.uid()
    )
    OR (
      auth_user_role() IN ('Branch Admin','Treasurer','Secretary')
      AND branch_id = auth_user_branch_id()
    )
  );

CREATE POLICY "Branch scoped contributions insert"
  ON contributions FOR INSERT
  TO authenticated
  WITH CHECK (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() IN ('Branch Admin','Treasurer')
      AND branch_id = auth_user_branch_id()
    )
    OR EXISTS (
      SELECT 1 FROM members m
      WHERE m.id = member_id AND m.user_id = auth.uid() AND m.status = 'approved'
    )
  );

CREATE POLICY "Branch scoped contributions update"
  ON contributions FOR UPDATE
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() IN ('Branch Admin','Treasurer')
      AND branch_id = auth_user_branch_id()
    )
  )
  WITH CHECK (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() IN ('Branch Admin','Treasurer')
      AND branch_id = auth_user_branch_id()
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- EVENTS TABLE
-- ─────────────────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "Admins can manage events" ON events;
DROP POLICY IF EXISTS "Branch Admins and Super Admins can manage events" ON events;
DROP POLICY IF EXISTS "Branch scoped events select" ON events;
DROP POLICY IF EXISTS "Branch scoped events insert" ON events;
DROP POLICY IF EXISTS "Branch scoped events update" ON events;
DROP POLICY IF EXISTS "Branch scoped events delete" ON events;

-- All members see global events + their own branch events
CREATE POLICY "Branch scoped events select"
  ON events FOR SELECT
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR branch_id IS NULL
    OR branch_id = auth_user_branch_id()
  );

CREATE POLICY "Branch scoped events insert"
  ON events FOR INSERT
  TO authenticated
  WITH CHECK (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() = 'Branch Admin'
      AND (branch_id IS NULL OR branch_id = auth_user_branch_id())
    )
  );

CREATE POLICY "Branch scoped events update"
  ON events FOR UPDATE
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() = 'Branch Admin'
      AND (branch_id IS NULL OR branch_id = auth_user_branch_id())
    )
  )
  WITH CHECK (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() = 'Branch Admin'
      AND (branch_id IS NULL OR branch_id = auth_user_branch_id())
    )
  );

CREATE POLICY "Branch scoped events delete"
  ON events FOR DELETE
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() = 'Branch Admin'
      AND (branch_id IS NULL OR branch_id = auth_user_branch_id())
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- SERMONS TABLE
-- ─────────────────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "Admins can manage sermons" ON sermons;
DROP POLICY IF EXISTS "Branch Admins and Super Admins can manage sermons" ON sermons;
DROP POLICY IF EXISTS "Branch scoped sermons select" ON sermons;
DROP POLICY IF EXISTS "Branch scoped sermons insert" ON sermons;
DROP POLICY IF EXISTS "Branch scoped sermons update" ON sermons;
DROP POLICY IF EXISTS "Branch scoped sermons delete" ON sermons;

CREATE POLICY "Branch scoped sermons select"
  ON sermons FOR SELECT
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR branch_id IS NULL
    OR branch_id = auth_user_branch_id()
  );

CREATE POLICY "Branch scoped sermons insert"
  ON sermons FOR INSERT
  TO authenticated
  WITH CHECK (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() = 'Branch Admin'
      AND (branch_id IS NULL OR branch_id = auth_user_branch_id())
    )
  );

CREATE POLICY "Branch scoped sermons update"
  ON sermons FOR UPDATE
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() = 'Branch Admin'
      AND (branch_id IS NULL OR branch_id = auth_user_branch_id())
    )
  )
  WITH CHECK (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() = 'Branch Admin'
      AND (branch_id IS NULL OR branch_id = auth_user_branch_id())
    )
  );

CREATE POLICY "Branch scoped sermons delete"
  ON sermons FOR DELETE
  TO authenticated
  USING (
    auth_user_role() = 'Super Admin'
    OR (
      auth_user_role() = 'Branch Admin'
      AND (branch_id IS NULL OR branch_id = auth_user_branch_id())
    )
  );
