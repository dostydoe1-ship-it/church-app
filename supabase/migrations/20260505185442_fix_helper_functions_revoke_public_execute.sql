/*
  # Fix helper functions: SECURITY DEFINER with revoked public execute

  The helper functions need SECURITY DEFINER so they can query the members
  table without hitting RLS (otherwise policies calling these functions would
  cause infinite recursion / circular dependency).

  The security scanner flags them because `authenticated` can call them via
  /rpc/. The correct fix is to REVOKE EXECUTE from authenticated/anon roles
  so they cannot be called directly, while still being usable inside RLS
  policies (which run as the function owner).
*/

-- Restore SECURITY DEFINER on all helper functions

CREATE OR REPLACE FUNCTION public.auth_user_branch_id()
  RETURNS uuid
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
SELECT branch_id FROM members WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.auth_user_role()
  RETURNS text
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
SELECT role::text FROM members WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_current_user_member_id()
  RETURNS uuid
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
SELECT id FROM members WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_role_for_delete()
  RETURNS TABLE(role text, status text, branch_id uuid)
  LANGUAGE sql
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
SELECT role, status, branch_id
FROM members
WHERE user_id = auth.uid()
LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_pending_checkins_count(admin_user_id uuid)
  RETURNS integer
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
SELECT COUNT(*)::integer
FROM self_check_ins sci
JOIN members requester ON requester.id = sci.member_id
JOIN members admin ON admin.user_id = admin_user_id
WHERE sci.status = 'pending'
AND admin.status = 'approved'
AND admin.role IN ('Super Admin', 'Branch Admin', 'Secretary')
AND (
  admin.role = 'Super Admin'
  OR admin.branch_id = requester.branch_id
);
$$;

CREATE OR REPLACE FUNCTION public.get_user_branch()
  RETURNS uuid
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  branch_id uuid;
BEGIN
  SELECT members.branch_id INTO branch_id
  FROM members
  WHERE user_id = auth.uid();
  RETURN branch_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_role()
  RETURNS TABLE(role text, status text, branch_id uuid)
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
SELECT role, status, branch_id
FROM members
WHERE user_id = auth.uid()
LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin_assistant()
  RETURNS boolean
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM members
    WHERE user_id = auth.uid()
    AND role IN ('Admin Assistant', 'Super Admin')
    AND status = 'approved'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_approved_member()
  RETURNS boolean
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM members
    WHERE user_id = auth.uid()
    AND status = 'approved'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
  RETURNS boolean
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM members
    WHERE user_id = auth.uid()
    AND role = 'Super Admin'
    AND status = 'approved'
  );
END;
$$;

-- Revoke direct execute access from anon and authenticated roles.
-- The functions are still callable by the postgres/service role (used by RLS policies).
REVOKE EXECUTE ON FUNCTION public.auth_user_branch_id() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auth_user_role() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_current_user_member_id() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_my_role_for_delete() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_pending_checkins_count(uuid) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_user_branch() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_user_role() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_admin_assistant() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_approved_member() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM anon, authenticated;
