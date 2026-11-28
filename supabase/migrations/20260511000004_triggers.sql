-- ============================================================
-- SYNAPSE — Migration 004: Trigger Bindings
-- ============================================================
-- Connects all trigger functions (defined in 002) to their
-- respective tables and events.
-- ============================================================

-- ------------------------------------------------------------
-- 1. PROFILE AUTO-CREATION (on new auth user)
-- ------------------------------------------------------------
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------
-- 2. JWT CLAIMS SYNC (on org membership changes)
-- ------------------------------------------------------------
CREATE TRIGGER on_org_member_created
  AFTER INSERT ON public.organization_members
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_org_member_change();

CREATE TRIGGER on_org_member_updated
  AFTER UPDATE ON public.organization_members
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_org_member_change();

CREATE TRIGGER on_org_member_deleted
  AFTER DELETE ON public.organization_members
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_org_member_change();

-- ------------------------------------------------------------
-- 3. ADMIN SAFETY GUARDS
-- ------------------------------------------------------------
CREATE TRIGGER prevent_last_admin_on_delete
  BEFORE DELETE ON public.organization_members
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_last_admin_removal();

CREATE TRIGGER prevent_last_admin_on_update
  BEFORE UPDATE OF role ON public.organization_members
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_last_admin_demotion();

-- ------------------------------------------------------------
-- 4. TASK IDENTIFIER GENERATION
-- ------------------------------------------------------------
CREATE TRIGGER on_task_created_generate_id
  BEFORE INSERT ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_task_identifier();

-- ------------------------------------------------------------
-- 5. ORG_ID AUTO-POPULATION (denormalization)
-- ------------------------------------------------------------
CREATE TRIGGER on_sprint_created_populate_org
  BEFORE INSERT ON public.sprints
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_populate_org_id_from_project();

CREATE TRIGGER on_comment_created_populate_org
  BEFORE INSERT ON public.task_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_populate_org_id_from_task();

-- ------------------------------------------------------------
-- 6. UPDATED_AT AUTO-REFRESH
-- ------------------------------------------------------------
CREATE TRIGGER set_updated_at_profiles
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at_organizations
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at_teams
  BEFORE UPDATE ON public.teams
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at_projects
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at_sprints
  BEFORE UPDATE ON public.sprints
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at_tasks
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at_task_comments
  BEFORE UPDATE ON public.task_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------
-- 7. AUDIT LOG TRIGGERS
-- ------------------------------------------------------------

-- Audit organization membership changes (role changes, additions, removals)
CREATE TRIGGER audit_org_members_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.organization_members
  FOR EACH ROW
  EXECUTE FUNCTION public.create_audit_log_entry();

-- Audit task changes
CREATE TRIGGER audit_task_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.create_audit_log_entry();

-- Audit project changes
CREATE TRIGGER audit_project_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.create_audit_log_entry();

-- Audit invitation changes
CREATE TRIGGER audit_invitation_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.invitations
  FOR EACH ROW
  EXECUTE FUNCTION public.create_audit_log_entry();

-- ------------------------------------------------------------
-- 8. REALTIME SUBSCRIPTIONS
-- ------------------------------------------------------------
-- Enable Supabase Realtime for tables that need live updates.
-- Clients subscribe to these for real-time collaboration.

ALTER PUBLICATION supabase_realtime ADD TABLE public.tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE public.task_comments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.sprints;
ALTER PUBLICATION supabase_realtime ADD TABLE public.organization_members;
