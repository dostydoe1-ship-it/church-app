-- Revoke PUBLIC EXECUTE grants from all SECURITY DEFINER functions.
-- anon inherits from PUBLIC, so this blocks unauthenticated RPC calls.
-- Re-grant to authenticated only for functions legitimately called by signed-in users.
-- create_attendance_from_checkin is a trigger function, so no direct client grants needed.

REVOKE EXECUTE ON FUNCTION public.auth_user_branch_id() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.auth_user_role() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_attendance_from_checkin() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_current_user_member_id() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_my_role_for_delete() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_pending_checkins_count(admin_user_id uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_user_branch() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_user_role() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_admin_assistant() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_approved_member() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM PUBLIC;

-- Re-grant to authenticated for functions used in RLS policies and client calls
GRANT EXECUTE ON FUNCTION public.auth_user_branch_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_current_user_member_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_role_for_delete() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_pending_checkins_count(admin_user_id uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_branch() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin_assistant() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_approved_member() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
