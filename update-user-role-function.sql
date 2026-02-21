-- ============================================================
-- RNEXPRO: update_user_role() + Fix Azizi's role
-- Run in: Supabase > SQL Editor
-- ============================================================

-- ── 1. Fix Azizi's role directly ─────────────────────────────
UPDATE public.users
SET role = 'Project Coordinator'
WHERE email = 'khairazizizi@gmail.com';

-- Verify
SELECT name, email, role FROM public.users WHERE email = 'khairazizizi@gmail.com';

-- ── 2. Create update_user_role() RPC ─────────────────────────
-- The users_update_own RLS policy blocks admins from updating
-- other users' rows. This SECURITY DEFINER function bypasses
-- RLS safely after validating the caller's role.

DROP FUNCTION IF EXISTS update_user_role(UUID, TEXT);

CREATE OR REPLACE FUNCTION update_user_role(
  p_user_id UUID,
  p_new_role TEXT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_target_name TEXT;
BEGIN
  -- 1. Verify caller is Main-Contractor
  SELECT role INTO v_caller_role
  FROM public.users
  WHERE id = auth.uid()
  LIMIT 1;

  IF v_caller_role IS DISTINCT FROM 'Main-Contractor' THEN
    RAISE EXCEPTION 'Unauthorized: only Main-Contractor can change roles';
  END IF;

  -- 2. Cannot change your own role
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot change your own role';
  END IF;

  -- 3. Validate new role
  IF p_new_role NOT IN ('Main-Contractor', 'Project Coordinator', 'Sub-Contractor', 'Client') THEN
    RAISE EXCEPTION 'Invalid role: %', p_new_role;
  END IF;

  -- 4. Check target user exists
  SELECT name INTO v_target_name
  FROM public.users WHERE id = p_user_id;

  IF v_target_name IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- 5. Update the role
  UPDATE public.users
  SET role = p_new_role
  WHERE id = p_user_id;

  RETURN json_build_object(
    'success', true,
    'message', v_target_name || ' role updated to ' || p_new_role
  );

EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'update_user_role error: %', SQLERRM;
END;
$$;

GRANT EXECUTE ON FUNCTION update_user_role(UUID, TEXT) TO authenticated;

-- Verify
SELECT proname, prosecdef FROM pg_proc WHERE proname = 'update_user_role';
