-- Recreate all SECURITY DEFINER functions as SECURITY INVOKER.
-- All functions only access data scoped to auth.uid() so no privilege
-- elevation is needed. SECURITY INVOKER means the function runs as the
-- calling role (authenticated), eliminating the scanner warnings entirely.
-- Also drop the broad storage SELECT policy since public bucket object URLs
-- are served directly by Supabase without needing a storage.objects policy.

CREATE OR REPLACE FUNCTION public.auth_user_branch_id()
  RETURNS uuid
  LANGUAGE sql
  STABLE
  SECURITY INVOKER
  SET search_path TO 'public'
AS $$
SELECT branch_id FROM members WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.auth_user_role()
  RETURNS text
  LANGUAGE sql
  STABLE
  SECURITY INVOKER
  SET search_path TO 'public'
AS $$
SELECT role::text FROM members WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_current_user_member_id()
  RETURNS uuid
  LANGUAGE sql
  STABLE
  SECURITY INVOKER
  SET search_path TO 'public'
AS $$
SELECT id FROM members WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_role_for_delete()
  RETURNS TABLE(role text, status text, branch_id uuid)
  LANGUAGE sql
  SECURITY INVOKER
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
  SECURITY INVOKER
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
  SECURITY INVOKER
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
  SECURITY INVOKER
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
  SECURITY INVOKER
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
  SECURITY INVOKER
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
  SECURITY INVOKER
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

-- Drop the broad storage SELECT policy — public bucket objects are accessible
-- via URL without this policy, so it only serves to allow file listing.
DROP POLICY IF EXISTS "Authenticated users can view profile pictures" ON storage.objects;
