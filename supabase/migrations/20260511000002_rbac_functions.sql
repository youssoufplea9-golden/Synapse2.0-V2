-- ============================================================
-- SYNAPSE — Migration 002: RBAC Functions & JWT Claims
-- ============================================================
-- This migration creates:
--   - Role hierarchy helpers
--   - Custom JWT claim injection (writes to auth.users.raw_app_meta_data)
--   - Profile auto-creation on signup
--   - Task identifier generation
--   - Organization creation (SECURITY DEFINER)
--   - Invitation acceptance
--   - Audit log helper
--   - Admin safety guards
-- ============================================================

-- ------------------------------------------------------------
-- 1. ROLE HIERARCHY
-- ------------------------------------------------------------

-- Returns a numeric weight for role comparison.
-- Higher weight = more privileged.
CREATE OR REPLACE FUNCTION public.role_weight(role public.app_role)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE role
    WHEN 'super_admin' THEN 100
    WHEN 'org_admin'   THEN 80
    WHEN 'manager'     THEN 60
    WHEN 'member'      THEN 40
    WHEN 'guest'       THEN 20
    ELSE 0
  END;
$$;

COMMENT ON FUNCTION public.role_weight IS 'Maps app_role to integer weight for hierarchical comparison';

-- ------------------------------------------------------------
-- 2. AUTHORIZATION HELPER
-- ------------------------------------------------------------

-- Checks if the current JWT holder has at least `required_role`
-- within the specified organization (or is a platform super admin).
-- Used by RLS policies for declarative access control.
CREATE OR REPLACE FUNCTION public.authorize(
  required_role public.app_role,
  target_org_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role_text text;
  user_role public.app_role;
BEGIN
  -- 1. Platform super-admin bypass
  IF coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'is_super_admin')::boolean,
    false
  ) THEN
    RETURN true;
  END IF;

  -- 2. Look up org-specific role from JWT claims
  user_role_text := auth.jwt() -> 'app_metadata' -> 'org_roles' ->> target_org_id::text;

  IF user_role_text IS NULL THEN
    RETURN false;
  END IF;

  user_role := user_role_text::public.app_role;

  -- 3. Compare weights
  RETURN public.role_weight(user_role) >= public.role_weight(required_role);
END;
$$;

COMMENT ON FUNCTION public.authorize IS 'RLS helper — checks if current user has required_role or higher in an org';

-- Convenience: check if user is a member of an org (any role)
CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT public.authorize('guest'::public.app_role, target_org_id);
$$;

-- ------------------------------------------------------------
-- 3. JWT CUSTOM CLAIMS MANAGEMENT
-- ------------------------------------------------------------

-- Builds the complete claims payload for a given user.
-- Called by the trigger on organization_members changes AND on profile changes.
CREATE OR REPLACE FUNCTION public.compute_user_claims(target_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  org_roles jsonb;
  is_admin boolean;
  current_meta jsonb;
BEGIN
  -- Build org_roles map: { "org-uuid": "role_name", ... }
  SELECT coalesce(
    jsonb_object_agg(om.org_id::text, om.role::text),
    '{}'::jsonb
  )
  INTO org_roles
  FROM public.organization_members om
  WHERE om.user_id = target_user_id;

  -- Check platform admin flag
  SELECT coalesce(p.is_platform_admin, false)
  INTO is_admin
  FROM public.profiles p
  WHERE p.id = target_user_id;

  -- Preserve existing app_metadata fields we don't manage
  SELECT coalesce(raw_app_meta_data, '{}'::jsonb)
  INTO current_meta
  FROM auth.users
  WHERE id = target_user_id;

  -- Merge our claims into existing metadata
  RETURN current_meta || jsonb_build_object(
    'org_roles', org_roles,
    'is_super_admin', coalesce(is_admin, false)
  );
END;
$$;

-- Trigger function: recalculates and persists JWT claims whenever
-- organization_members rows change.
CREATE OR REPLACE FUNCTION public.handle_org_member_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  affected_user_id uuid;
  new_claims jsonb;
BEGIN
  -- Determine which user is affected
  IF TG_OP = 'DELETE' THEN
    affected_user_id := OLD.user_id;
  ELSE
    affected_user_id := NEW.user_id;
  END IF;

  -- Recompute claims
  new_claims := public.compute_user_claims(affected_user_id);

  -- Persist to auth.users (reflected in next JWT refresh)
  UPDATE auth.users
  SET raw_app_meta_data = new_claims
  WHERE id = affected_user_id;

  RETURN coalesce(NEW, OLD);
END;
$$;

COMMENT ON FUNCTION public.handle_org_member_change IS 'Trigger: syncs org roles into auth JWT claims on membership changes';

-- ------------------------------------------------------------
-- 4. PROFILE AUTO-CREATION ON SIGNUP
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, avatar_url)
  VALUES (
    NEW.id,
    coalesce(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', ''),
    coalesce(NEW.email, NEW.raw_user_meta_data ->> 'email', ''),
    coalesce(NEW.raw_user_meta_data ->> 'avatar_url', NEW.raw_user_meta_data ->> 'picture', '')
  );

  -- Initialize JWT claims (empty org_roles, not super admin)
  UPDATE auth.users
  SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object(
    'org_roles', '{}'::jsonb,
    'is_super_admin', false
  )
  WHERE id = NEW.id;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.handle_new_user IS 'Trigger: auto-creates a profile row when a new auth user is created';

-- ------------------------------------------------------------
-- 5. TASK IDENTIFIER GENERATION
-- ------------------------------------------------------------

-- Auto-generates sequential identifiers like "SYN-42" on task creation.
-- Uses atomic UPDATE on projects.task_counter to prevent race conditions.
CREATE OR REPLACE FUNCTION public.generate_task_identifier()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  proj_identifier text;
  next_number integer;
BEGIN
  -- Atomically increment counter (row lock prevents duplicates)
  UPDATE public.projects
  SET task_counter = task_counter + 1
  WHERE id = NEW.project_id
  RETURNING task_counter, identifier INTO next_number, proj_identifier;

  IF proj_identifier IS NULL THEN
    RAISE EXCEPTION 'Project not found: %', NEW.project_id;
  END IF;

  NEW.identifier := upper(proj_identifier) || '-' || next_number;

  -- Auto-populate org_id from the project if not set
  IF NEW.org_id IS NULL THEN
    SELECT org_id INTO NEW.org_id FROM public.projects WHERE id = NEW.project_id;
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.generate_task_identifier IS 'Trigger: generates sequential task IDs (e.g., SYN-42) using atomic project counter';

-- ------------------------------------------------------------
-- 6. ORGANIZATION CREATION (SECURITY DEFINER)
-- ------------------------------------------------------------

-- Creates an org AND adds the creator as org_admin in a single
-- transaction, bypassing the chicken-and-egg RLS problem.
CREATE OR REPLACE FUNCTION public.create_organization(
  org_name text,
  org_slug text,
  org_logo_url text DEFAULT NULL,
  org_billing_email text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_org_id uuid;
  caller_id uuid;
BEGIN
  caller_id := auth.uid();

  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Validate slug format
  IF org_slug !~ '^[a-z0-9][a-z0-9-]{0,38}[a-z0-9]$' THEN
    RAISE EXCEPTION 'Invalid slug format. Must be lowercase alphanumeric with hyphens, 2-40 chars.';
  END IF;

  -- Create the organization
  INSERT INTO public.organizations (name, slug, logo_url, billing_email, created_by)
  VALUES (org_name, org_slug, org_logo_url, org_billing_email, caller_id)
  RETURNING id INTO new_org_id;

  -- Add creator as org_admin
  INSERT INTO public.organization_members (org_id, user_id, role)
  VALUES (new_org_id, caller_id, 'org_admin');

  -- The org_member trigger will update JWT claims automatically

  RETURN new_org_id;
END;
$$;

COMMENT ON FUNCTION public.create_organization IS 'Creates an org and bootstraps the creator as org_admin (bypasses RLS)';

-- ------------------------------------------------------------
-- 7. INVITATION ACCEPTANCE
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.accept_invitation(invitation_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inv record;
  caller_id uuid;
BEGIN
  caller_id := auth.uid();

  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Find and validate the invitation
  SELECT * INTO inv
  FROM public.invitations
  WHERE token = invitation_token
    AND status = 'pending'
    AND expires_at > now()
  FOR UPDATE;  -- Lock the row

  IF inv IS NULL THEN
    RAISE EXCEPTION 'Invitation not found, expired, or already used';
  END IF;

  -- Verify the caller's email matches the invitation
  IF (SELECT email FROM auth.users WHERE id = caller_id) != inv.email THEN
    RAISE EXCEPTION 'This invitation was sent to a different email address';
  END IF;

  -- Add user to the organization
  INSERT INTO public.organization_members (org_id, user_id, role)
  VALUES (inv.org_id, caller_id, inv.role)
  ON CONFLICT (org_id, user_id) DO UPDATE SET role = EXCLUDED.role;

  -- Mark invitation as accepted
  UPDATE public.invitations
  SET status = 'accepted'
  WHERE id = inv.id;

  RETURN jsonb_build_object(
    'org_id', inv.org_id,
    'role', inv.role::text,
    'message', 'Successfully joined the organization'
  );
END;
$$;

-- ------------------------------------------------------------
-- 8. AUDIT LOG HELPER
-- ------------------------------------------------------------

-- Generic audit trigger — attach to any table with org_id + id columns.
CREATE OR REPLACE FUNCTION public.create_audit_log_entry()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  audit_org_id uuid;
  audit_entity_id uuid;
BEGIN
  -- Determine org_id and entity_id from the affected row
  IF TG_OP = 'DELETE' THEN
    audit_org_id := OLD.org_id;
    audit_entity_id := OLD.id;
  ELSE
    audit_org_id := NEW.org_id;
    audit_entity_id := NEW.id;
  END IF;

  INSERT INTO public.audit_logs (org_id, actor_id, action, entity_type, entity_id, old_data, new_data)
  VALUES (
    audit_org_id,
    auth.uid(),
    TG_OP,
    TG_TABLE_NAME,
    audit_entity_id,
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END
  );

  RETURN coalesce(NEW, OLD);
END;
$$;

-- ------------------------------------------------------------
-- 9. ADMIN SAFETY GUARDS
-- ------------------------------------------------------------

-- Prevents removal of the last org_admin from an organization.
CREATE OR REPLACE FUNCTION public.prevent_last_admin_removal()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  remaining_admins integer;
BEGIN
  -- Only check if the affected member was an admin
  IF OLD.role NOT IN ('org_admin') THEN
    RETURN OLD;
  END IF;

  SELECT count(*) INTO remaining_admins
  FROM public.organization_members
  WHERE org_id = OLD.org_id
    AND role = 'org_admin'
    AND id != OLD.id;

  IF remaining_admins = 0 THEN
    RAISE EXCEPTION 'Cannot remove the last organization admin. Transfer ownership first.';
  END IF;

  RETURN OLD;
END;
$$;

-- Prevents demotion of the last org_admin.
CREATE OR REPLACE FUNCTION public.prevent_last_admin_demotion()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  remaining_admins integer;
BEGIN
  IF OLD.role = 'org_admin' AND NEW.role != 'org_admin' THEN
    SELECT count(*) INTO remaining_admins
    FROM public.organization_members
    WHERE org_id = OLD.org_id
      AND role = 'org_admin'
      AND id != OLD.id;

    IF remaining_admins = 0 THEN
      RAISE EXCEPTION 'Cannot demote the last organization admin. Promote another admin first.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Auto-populate org_id on child entities from their parent.
-- Used for sprint and comment creation where org_id is denormalized.
CREATE OR REPLACE FUNCTION public.auto_populate_org_id_from_project()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.org_id IS NULL AND NEW.project_id IS NOT NULL THEN
    SELECT org_id INTO NEW.org_id FROM public.projects WHERE id = NEW.project_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.auto_populate_org_id_from_task()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.org_id IS NULL AND NEW.task_id IS NOT NULL THEN
    SELECT org_id INTO NEW.org_id FROM public.tasks WHERE id = NEW.task_id;
  END IF;
  RETURN NEW;
END;
$$;
