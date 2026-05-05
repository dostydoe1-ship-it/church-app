/*
  # Fix SECURITY DEFINER exposure via /rpc/

  All helper functions are moved to the `private` schema which PostgREST
  does not expose. This removes the /rpc/ attack surface while keeping the
  functions fully functional inside RLS policies (which run in the DB context).

  All RLS policies across attendance, contributions, events, sermons, and
  members tables are rebuilt to reference private.* instead of public.*.
  The old public.* functions are then dropped with CASCADE.
*/

CREATE SCHEMA IF NOT EXISTS private;

-- ── Recreate helper functions in private schema ──

CREATE OR REPLACE FUNCTION private.auth_user_branch_id()
  RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT branch_id FROM members WHERE user_id = auth.uid() LIMIT 1; $$;

CREATE OR REPLACE FUNCTION private.auth_user_role()
  RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT role::text FROM members WHERE user_id = auth.uid() LIMIT 1; $$;

CREATE OR REPLACE FUNCTION private.get_current_user_member_id()
  RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT id FROM members WHERE user_id = auth.uid() LIMIT 1; $$;

CREATE OR REPLACE FUNCTION private.get_my_role_for_delete()
  RETURNS TABLE(role text, status text, branch_id uuid)
  LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $$
SELECT role, status, branch_id FROM members WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.get_pending_checkins_count(admin_user_id uuid)
  RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
SELECT COUNT(*)::integer
FROM self_check_ins sci
JOIN members requester ON requester.id = sci.member_id
JOIN members admin ON admin.user_id = admin_user_id
WHERE sci.status = 'pending'
  AND admin.status = 'approved'
  AND admin.role IN ('Super Admin', 'Branch Admin', 'Secretary')
  AND (admin.role = 'Super Admin' OR admin.branch_id = requester.branch_id);
$$;

CREATE OR REPLACE FUNCTION private.get_user_branch()
  RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE v_branch_id uuid;
BEGIN
  SELECT members.branch_id INTO v_branch_id FROM members WHERE user_id = auth.uid();
  RETURN v_branch_id;
END;
$$;

CREATE OR REPLACE FUNCTION private.get_user_role()
  RETURNS TABLE(role text, status text, branch_id uuid)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT role, status, branch_id FROM members WHERE user_id = auth.uid() LIMIT 1; $$;

CREATE OR REPLACE FUNCTION private.is_admin_assistant()
  RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM members WHERE user_id = auth.uid()
    AND role IN ('Admin Assistant', 'Super Admin') AND status = 'approved'
  );
END;
$$;

CREATE OR REPLACE FUNCTION private.is_approved_member()
  RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM members WHERE user_id = auth.uid() AND status = 'approved');
END;
$$;

CREATE OR REPLACE FUNCTION private.is_super_admin()
  RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM members WHERE user_id = auth.uid()
    AND role = 'Super Admin' AND status = 'approved'
  );
END;
$$;

GRANT USAGE ON SCHEMA private TO authenticated, anon;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO authenticated, anon;

-- ── Rebuild attendance policies ──

DROP POLICY IF EXISTS "Branch scoped attendance select" ON attendance;
DROP POLICY IF EXISTS "Branch scoped attendance insert" ON attendance;
DROP POLICY IF EXISTS "Branch scoped attendance update" ON attendance;

CREATE POLICY "Branch scoped attendance select" ON attendance FOR SELECT TO authenticated
  USING (
    (private.auth_user_role() = 'Super Admin')
    OR (EXISTS (SELECT 1 FROM members m WHERE m.id = attendance.member_id AND m.user_id = auth.uid()))
    OR (private.auth_user_role() = ANY (ARRAY['Branch Admin','Admin Assistant','Secretary','Treasurer'])
        AND branch_id = private.auth_user_branch_id())
  );

CREATE POLICY "Branch scoped attendance insert" ON attendance FOR INSERT TO authenticated
  WITH CHECK (
    (private.auth_user_role() = 'Super Admin')
    OR (private.auth_user_role() = ANY (ARRAY['Branch Admin','Admin Assistant','Secretary','Treasurer'])
        AND branch_id = private.auth_user_branch_id())
    OR (EXISTS (SELECT 1 FROM members m WHERE m.id = attendance.member_id AND m.user_id = auth.uid()))
  );

CREATE POLICY "Branch scoped attendance update" ON attendance FOR UPDATE TO authenticated
  USING (
    (private.auth_user_role() = 'Super Admin')
    OR (private.auth_user_role() = ANY (ARRAY['Branch Admin','Admin Assistant','Secretary','Treasurer'])
        AND branch_id = private.auth_user_branch_id())
  )
  WITH CHECK (
    (private.auth_user_role() = 'Super Admin')
    OR (private.auth_user_role() = ANY (ARRAY['Branch Admin','Admin Assistant','Secretary','Treasurer'])
        AND branch_id = private.auth_user_branch_id())
  );

-- ── Rebuild contributions policies ──

DROP POLICY IF EXISTS "Branch scoped contributions select" ON contributions;
DROP POLICY IF EXISTS "Branch scoped contributions insert" ON contributions;
DROP POLICY IF EXISTS "Branch scoped contributions update" ON contributions;
DROP POLICY IF EXISTS "Admins can delete contributions" ON contributions;
DROP POLICY IF EXISTS "Super Admin can add contributions for any member" ON contributions;
DROP POLICY IF EXISTS "Super Admin can view all contributions" ON contributions;

CREATE POLICY "Branch scoped contributions select" ON contributions FOR SELECT TO authenticated
  USING (
    (private.auth_user_role() = 'Super Admin')
    OR (EXISTS (SELECT 1 FROM members m WHERE m.id = contributions.member_id AND m.user_id = auth.uid()))
    OR (private.auth_user_role() = ANY (ARRAY['Branch Admin','Treasurer','Secretary'])
        AND branch_id = private.auth_user_branch_id())
  );

CREATE POLICY "Branch scoped contributions insert" ON contributions FOR INSERT TO authenticated
  WITH CHECK (
    (private.auth_user_role() = 'Super Admin')
    OR (private.auth_user_role() = ANY (ARRAY['Branch Admin','Treasurer'])
        AND branch_id = private.auth_user_branch_id())
    OR (EXISTS (SELECT 1 FROM members m WHERE m.id = contributions.member_id AND m.user_id = auth.uid() AND m.status = 'approved'))
  );

CREATE POLICY "Branch scoped contributions update" ON contributions FOR UPDATE TO authenticated
  USING (
    (private.auth_user_role() = 'Super Admin')
    OR (private.auth_user_role() = ANY (ARRAY['Branch Admin','Treasurer'])
        AND branch_id = private.auth_user_branch_id())
  )
  WITH CHECK (
    (private.auth_user_role() = 'Super Admin')
    OR (private.auth_user_role() = ANY (ARRAY['Branch Admin','Treasurer'])
        AND branch_id = private.auth_user_branch_id())
  );

CREATE POLICY "Admins can delete contributions" ON contributions FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM private.get_my_role_for_delete() me
      WHERE me.status = 'approved'
        AND (me.role = 'Super Admin'
             OR (me.role = ANY (ARRAY['Branch Admin','Treasurer'])
                 AND me.branch_id = contributions.branch_id))
    )
  );

CREATE POLICY "Super Admin can add contributions for any member" ON contributions FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM private.get_user_role() r WHERE r.role = 'Super Admin' AND r.status = 'approved')
  );

CREATE POLICY "Super Admin can view all contributions" ON contributions FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM private.get_user_role() r WHERE r.role = 'Super Admin' AND r.status = 'approved')
  );

-- ── Rebuild events policies ──

DROP POLICY IF EXISTS "Branch scoped events select" ON events;
DROP POLICY IF EXISTS "Branch scoped events insert" ON events;
DROP POLICY IF EXISTS "Branch scoped events update" ON events;
DROP POLICY IF EXISTS "Branch scoped events delete" ON events;
DROP POLICY IF EXISTS "Admins can update events" ON events;
DROP POLICY IF EXISTS "Admins can delete events" ON events;

CREATE POLICY "Branch scoped events select" ON events FOR SELECT TO authenticated
  USING (
    (private.auth_user_role() = 'Super Admin')
    OR (branch_id IS NULL)
    OR (branch_id = private.auth_user_branch_id())
  );

CREATE POLICY "Branch scoped events insert" ON events FOR INSERT TO authenticated
  WITH CHECK (
    (private.auth_user_role() = 'Super Admin')
    OR ((private.auth_user_role() = 'Branch Admin')
        AND ((branch_id IS NULL) OR (branch_id = private.auth_user_branch_id())))
  );

CREATE POLICY "Branch scoped events update" ON events FOR UPDATE TO authenticated
  USING (
    (private.auth_user_role() = 'Super Admin')
    OR ((private.auth_user_role() = 'Branch Admin')
        AND ((branch_id IS NULL) OR (branch_id = private.auth_user_branch_id())))
  )
  WITH CHECK (
    (private.auth_user_role() = 'Super Admin')
    OR ((private.auth_user_role() = 'Branch Admin')
        AND ((branch_id IS NULL) OR (branch_id = private.auth_user_branch_id())))
  );

CREATE POLICY "Branch scoped events delete" ON events FOR DELETE TO authenticated
  USING (
    (private.auth_user_role() = 'Super Admin')
    OR ((private.auth_user_role() = 'Branch Admin')
        AND ((branch_id IS NULL) OR (branch_id = private.auth_user_branch_id())))
  );

CREATE POLICY "Admins can update events" ON events FOR UPDATE TO authenticated
  USING (
    private.is_super_admin()
    OR (EXISTS (SELECT 1 FROM members WHERE members.user_id = auth.uid() AND members.role = ANY (ARRAY['Branch Admin','Super Admin'])))
  )
  WITH CHECK (
    private.is_super_admin()
    OR (EXISTS (SELECT 1 FROM members WHERE members.user_id = auth.uid() AND members.role = ANY (ARRAY['Branch Admin','Super Admin'])))
  );

CREATE POLICY "Admins can delete events" ON events FOR DELETE TO authenticated
  USING (
    private.is_super_admin()
    OR (EXISTS (SELECT 1 FROM members WHERE members.user_id = auth.uid() AND members.role = ANY (ARRAY['Branch Admin','Super Admin'])))
  );

-- ── Rebuild sermons policies ──

DROP POLICY IF EXISTS "Branch scoped sermons select" ON sermons;
DROP POLICY IF EXISTS "Branch scoped sermons insert" ON sermons;
DROP POLICY IF EXISTS "Branch scoped sermons update" ON sermons;
DROP POLICY IF EXISTS "Branch scoped sermons delete" ON sermons;

CREATE POLICY "Branch scoped sermons select" ON sermons FOR SELECT TO authenticated
  USING (
    (private.auth_user_role() = 'Super Admin')
    OR (branch_id IS NULL)
    OR (branch_id = private.auth_user_branch_id())
  );

CREATE POLICY "Branch scoped sermons insert" ON sermons FOR INSERT TO authenticated
  WITH CHECK (
    (private.auth_user_role() = 'Super Admin')
    OR ((private.auth_user_role() = 'Branch Admin')
        AND ((branch_id IS NULL) OR (branch_id = private.auth_user_branch_id())))
  );

CREATE POLICY "Branch scoped sermons update" ON sermons FOR UPDATE TO authenticated
  USING (
    (private.auth_user_role() = 'Super Admin')
    OR ((private.auth_user_role() = 'Branch Admin')
        AND ((branch_id IS NULL) OR (branch_id = private.auth_user_branch_id())))
  )
  WITH CHECK (
    (private.auth_user_role() = 'Super Admin')
    OR ((private.auth_user_role() = 'Branch Admin')
        AND ((branch_id IS NULL) OR (branch_id = private.auth_user_branch_id())))
  );

CREATE POLICY "Branch scoped sermons delete" ON sermons FOR DELETE TO authenticated
  USING (
    (private.auth_user_role() = 'Super Admin')
    OR ((private.auth_user_role() = 'Branch Admin')
        AND ((branch_id IS NULL) OR (branch_id = private.auth_user_branch_id())))
  );

-- ── Rebuild members policies ──

DROP POLICY IF EXISTS "Branch scoped members select" ON members;
DROP POLICY IF EXISTS "Branch scoped members insert" ON members;
DROP POLICY IF EXISTS "Branch scoped members update" ON members;
DROP POLICY IF EXISTS "Admins can delete members" ON members;
DROP POLICY IF EXISTS "members_select_branch_admin" ON members;
DROP POLICY IF EXISTS "members_select_super_admin" ON members;
DROP POLICY IF EXISTS "members_update_super_admin" ON members;

CREATE POLICY "Branch scoped members select" ON members FOR SELECT TO authenticated
  USING (
    (private.auth_user_role() = 'Super Admin')
    OR (user_id = auth.uid())
    OR (private.auth_user_role() = ANY (ARRAY['Branch Admin','Admin Assistant','Secretary','Treasurer'])
        AND branch_id = private.auth_user_branch_id())
  );

CREATE POLICY "Branch scoped members insert" ON members FOR INSERT TO authenticated
  WITH CHECK (
    (private.auth_user_role() = 'Super Admin')
    OR (user_id = auth.uid())
    OR (private.auth_user_role() = ANY (ARRAY['Branch Admin','Admin Assistant'])
        AND branch_id = private.auth_user_branch_id())
  );

CREATE POLICY "Branch scoped members update" ON members FOR UPDATE TO authenticated
  USING (
    (private.auth_user_role() = 'Super Admin')
    OR (user_id = auth.uid())
    OR (private.auth_user_role() = ANY (ARRAY['Branch Admin','Admin Assistant'])
        AND branch_id = private.auth_user_branch_id())
  )
  WITH CHECK (
    (private.auth_user_role() = 'Super Admin')
    OR (user_id = auth.uid())
    OR (private.auth_user_role() = ANY (ARRAY['Branch Admin','Admin Assistant'])
        AND branch_id = private.auth_user_branch_id())
  );

CREATE POLICY "members_select_branch_admin" ON members FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM private.get_user_role() r
      WHERE r.role = ANY (ARRAY['Branch Admin','Admin Assistant'])
        AND r.status = 'approved'
        AND r.branch_id = members.branch_id
    )
  );

CREATE POLICY "members_select_super_admin" ON members FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM private.get_user_role() r WHERE r.role = 'Super Admin' AND r.status = 'approved')
  );

CREATE POLICY "members_update_super_admin" ON members FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM private.get_user_role() r WHERE r.role = 'Super Admin' AND r.status = 'approved')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM private.get_user_role() r WHERE r.role = 'Super Admin' AND r.status = 'approved')
  );

CREATE POLICY "Admins can delete members" ON members FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM private.get_my_role_for_delete() me
      WHERE me.status = 'approved'
        AND (me.role = 'Super Admin'
             OR (me.role = 'Branch Admin' AND me.branch_id = members.branch_id))
    )
  );

-- ── Drop old public helper functions (CASCADE removes dependent policies) ──

DROP FUNCTION IF EXISTS public.auth_user_branch_id() CASCADE;
DROP FUNCTION IF EXISTS public.auth_user_role() CASCADE;
DROP FUNCTION IF EXISTS public.get_current_user_member_id() CASCADE;
DROP FUNCTION IF EXISTS public.get_my_role_for_delete() CASCADE;
DROP FUNCTION IF EXISTS public.get_pending_checkins_count(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.get_user_branch() CASCADE;
DROP FUNCTION IF EXISTS public.get_user_role() CASCADE;
DROP FUNCTION IF EXISTS public.is_admin_assistant() CASCADE;
DROP FUNCTION IF EXISTS public.is_approved_member() CASCADE;
DROP FUNCTION IF EXISTS public.is_super_admin() CASCADE;
