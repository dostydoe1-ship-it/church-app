/*
  # Restore EXECUTE grants on helper functions

  RLS policies call these functions while running in the context of the
  authenticated user. Revoking EXECUTE from authenticated broke the policies
  because Postgres checks EXECUTE permission before invoking the function,
  even inside a policy expression.

  These functions are SECURITY DEFINER so they safely bypass RLS internally.
  They only ever return data scoped to auth.uid(), so granting EXECUTE to
  authenticated does not expose any cross-user data.
*/

GRANT EXECUTE ON FUNCTION public.auth_user_branch_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_current_user_member_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_role_for_delete() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_pending_checkins_count(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_branch() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin_assistant() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_approved_member() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
