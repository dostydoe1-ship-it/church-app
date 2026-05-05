-- Fix Security Issues
-- 1. Revoke anon EXECUTE from all SECURITY DEFINER functions
-- 2. Restrict storage SELECT policy to authenticated users only

-- Revoke anon from all SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.auth_user_branch_id() FROM anon;
REVOKE EXECUTE ON FUNCTION public.auth_user_role() FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_attendance_from_checkin() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_current_user_member_id() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_my_role_for_delete() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_pending_checkins_count(admin_user_id uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_user_branch() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_user_role() FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_admin_assistant() FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_approved_member() FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM anon;

-- Trigger function is internal-only, revoke from authenticated too
REVOKE EXECUTE ON FUNCTION public.create_attendance_from_checkin() FROM authenticated;

-- Replace broad storage SELECT policy with authenticated-only version
DROP POLICY IF EXISTS "Anyone can view profile pictures" ON storage.objects;

CREATE POLICY "Authenticated users can view profile pictures"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'profile-pictures');
