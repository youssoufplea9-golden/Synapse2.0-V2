-- ============================================================
-- SYNAPSE — Migration 003: Row Level Security Policies
-- ============================================================
-- Every table has granular SELECT/INSERT/UPDATE/DELETE policies.
-- All policies leverage JWT custom claims (via the authorize()
-- helper) for O(1) role checks — no per-query joins needed.
-- ============================================================

-- ============================================================
-- PROFILES
-- ============================================================

-- Any authenticated user can see any profile (needed for @mentions, team views)
CREATE POLICY "profiles_select_authenticated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

-- Users can only update their own profile
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Profiles are created by the handle_new_user trigger (service role),
-- but we allow INSERT for the trigger context
CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- No direct profile deletion (cascades from auth.users)
-- No DELETE policy = denied by default with RLS enabled

-- ============================================================
-- ORGANIZATIONS
-- ============================================================

-- Members can see their orgs (checked via JWT claims)
CREATE POLICY "organizations_select_member"
  ON public.organizations FOR SELECT
  TO authenticated
  USING (
    public.is_org_member(id)
    AND deleted_at IS NULL
  );

-- Any authenticated user can create an org (via the create_organization RPC)
-- Direct INSERT is restricted; use the RPC instead.
CREATE POLICY "organizations_insert_authenticated"
  ON public.organizations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

-- Only org_admin+ can update org settings
CREATE POLICY "organizations_update_admin"
  ON public.organizations FOR UPDATE
  TO authenticated
  USING (public.authorize('org_admin'::public.app_role, id))
  WITH CHECK (public.authorize('org_admin'::public.app_role, id));

-- Soft delete only — org_admin can set deleted_at
-- Hard delete restricted to service role
CREATE POLICY "organizations_delete_super_admin"
  ON public.organizations FOR DELETE
  TO authenticated
  USING (
    coalesce((auth.jwt() -> 'app_metadata' ->> 'is_super_admin')::boolean, false)
  );

-- ============================================================
-- ORGANIZATION MEMBERS
-- ============================================================

-- Members can see who else is in their org
CREATE POLICY "org_members_select_member"
  ON public.organization_members FOR SELECT
  TO authenticated
  USING (public.is_org_member(org_id));

-- Only org_admin+ can add members
CREATE POLICY "org_members_insert_admin"
  ON public.organization_members FOR INSERT
  TO authenticated
  WITH CHECK (public.authorize('org_admin'::public.app_role, org_id));

-- Only org_admin+ can change roles
CREATE POLICY "org_members_update_admin"
  ON public.organization_members FOR UPDATE
  TO authenticated
  USING (public.authorize('org_admin'::public.app_role, org_id))
  WITH CHECK (public.authorize('org_admin'::public.app_role, org_id));

-- Only org_admin+ can remove members
CREATE POLICY "org_members_delete_admin"
  ON public.organization_members FOR DELETE
  TO authenticated
  USING (public.authorize('org_admin'::public.app_role, org_id));

-- ============================================================
-- TEAMS
-- ============================================================

-- Org members can view teams
CREATE POLICY "teams_select_member"
  ON public.teams FOR SELECT
  TO authenticated
  USING (
    public.is_org_member(org_id)
    AND deleted_at IS NULL
  );

-- Manager+ can create teams
CREATE POLICY "teams_insert_manager"
  ON public.teams FOR INSERT
  TO authenticated
  WITH CHECK (public.authorize('manager'::public.app_role, org_id));

-- Manager+ can update teams
CREATE POLICY "teams_update_manager"
  ON public.teams FOR UPDATE
  TO authenticated
  USING (public.authorize('manager'::public.app_role, org_id))
  WITH CHECK (public.authorize('manager'::public.app_role, org_id));

-- Only org_admin+ can delete teams
CREATE POLICY "teams_delete_admin"
  ON public.teams FOR DELETE
  TO authenticated
  USING (public.authorize('org_admin'::public.app_role, org_id));

-- ============================================================
-- TEAM MEMBERS
-- ============================================================

-- Org members can see team compositions
CREATE POLICY "team_members_select_member"
  ON public.team_members FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_members.team_id
        AND public.is_org_member(t.org_id)
    )
  );

-- Manager+ can add people to teams
CREATE POLICY "team_members_insert_manager"
  ON public.team_members FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_members.team_id
        AND public.authorize('manager'::public.app_role, t.org_id)
    )
  );

-- Manager+ can remove from teams
CREATE POLICY "team_members_delete_manager"
  ON public.team_members FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_members.team_id
        AND public.authorize('manager'::public.app_role, t.org_id)
    )
  );

-- ============================================================
-- PROJECTS
-- ============================================================

-- Org members can view projects
CREATE POLICY "projects_select_member"
  ON public.projects FOR SELECT
  TO authenticated
  USING (
    public.is_org_member(org_id)
    AND deleted_at IS NULL
  );

-- Manager+ can create projects
CREATE POLICY "projects_insert_manager"
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK (public.authorize('manager'::public.app_role, org_id));

-- Manager+ or project lead can update
CREATE POLICY "projects_update_manager_or_lead"
  ON public.projects FOR UPDATE
  TO authenticated
  USING (
    public.authorize('manager'::public.app_role, org_id)
    OR lead_id = auth.uid()
  )
  WITH CHECK (
    public.authorize('manager'::public.app_role, org_id)
    OR lead_id = auth.uid()
  );

-- Only org_admin+ can delete projects
CREATE POLICY "projects_delete_admin"
  ON public.projects FOR DELETE
  TO authenticated
  USING (public.authorize('org_admin'::public.app_role, org_id));

-- ============================================================
-- LABELS
-- ============================================================

CREATE POLICY "labels_select_member"
  ON public.labels FOR SELECT
  TO authenticated
  USING (public.is_org_member(org_id));

CREATE POLICY "labels_insert_manager"
  ON public.labels FOR INSERT
  TO authenticated
  WITH CHECK (public.authorize('manager'::public.app_role, org_id));

CREATE POLICY "labels_update_manager"
  ON public.labels FOR UPDATE
  TO authenticated
  USING (public.authorize('manager'::public.app_role, org_id))
  WITH CHECK (public.authorize('manager'::public.app_role, org_id));

CREATE POLICY "labels_delete_admin"
  ON public.labels FOR DELETE
  TO authenticated
  USING (public.authorize('org_admin'::public.app_role, org_id));

-- ============================================================
-- SPRINTS
-- ============================================================

CREATE POLICY "sprints_select_member"
  ON public.sprints FOR SELECT
  TO authenticated
  USING (public.is_org_member(org_id));

CREATE POLICY "sprints_insert_manager"
  ON public.sprints FOR INSERT
  TO authenticated
  WITH CHECK (public.authorize('manager'::public.app_role, org_id));

CREATE POLICY "sprints_update_manager"
  ON public.sprints FOR UPDATE
  TO authenticated
  USING (public.authorize('manager'::public.app_role, org_id))
  WITH CHECK (public.authorize('manager'::public.app_role, org_id));

CREATE POLICY "sprints_delete_admin"
  ON public.sprints FOR DELETE
  TO authenticated
  USING (public.authorize('org_admin'::public.app_role, org_id));

-- ============================================================
-- TASKS
-- ============================================================

-- Org members can view all tasks in their org
CREATE POLICY "tasks_select_member"
  ON public.tasks FOR SELECT
  TO authenticated
  USING (public.is_org_member(org_id));

-- Member+ can create tasks
CREATE POLICY "tasks_insert_member"
  ON public.tasks FOR INSERT
  TO authenticated
  WITH CHECK (public.authorize('member'::public.app_role, org_id));

-- Assignee, reporter, or manager+ can update tasks
CREATE POLICY "tasks_update_assignee_reporter_manager"
  ON public.tasks FOR UPDATE
  TO authenticated
  USING (
    assignee_id = auth.uid()
    OR reporter_id = auth.uid()
    OR public.authorize('manager'::public.app_role, org_id)
  )
  WITH CHECK (
    assignee_id = auth.uid()
    OR reporter_id = auth.uid()
    OR public.authorize('manager'::public.app_role, org_id)
  );

-- Manager+ can delete tasks
CREATE POLICY "tasks_delete_manager"
  ON public.tasks FOR DELETE
  TO authenticated
  USING (public.authorize('manager'::public.app_role, org_id));

-- ============================================================
-- TASK LABELS (junction)
-- ============================================================

CREATE POLICY "task_labels_select_member"
  ON public.task_labels FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_labels.task_id
        AND public.is_org_member(t.org_id)
    )
  );

CREATE POLICY "task_labels_insert_member"
  ON public.task_labels FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_labels.task_id
        AND public.authorize('member'::public.app_role, t.org_id)
    )
  );

CREATE POLICY "task_labels_delete_member"
  ON public.task_labels FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_labels.task_id
        AND public.authorize('member'::public.app_role, t.org_id)
    )
  );

-- ============================================================
-- TASK COMMENTS
-- ============================================================

-- Org members can view comments
CREATE POLICY "task_comments_select_member"
  ON public.task_comments FOR SELECT
  TO authenticated
  USING (public.is_org_member(org_id));

-- Member+ can add comments
CREATE POLICY "task_comments_insert_member"
  ON public.task_comments FOR INSERT
  TO authenticated
  WITH CHECK (
    public.authorize('member'::public.app_role, org_id)
    AND author_id = auth.uid()
  );

-- Authors can edit their own comments
CREATE POLICY "task_comments_update_own"
  ON public.task_comments FOR UPDATE
  TO authenticated
  USING (author_id = auth.uid())
  WITH CHECK (author_id = auth.uid());

-- Authors or manager+ can delete comments
CREATE POLICY "task_comments_delete_own_or_manager"
  ON public.task_comments FOR DELETE
  TO authenticated
  USING (
    author_id = auth.uid()
    OR public.authorize('manager'::public.app_role, org_id)
  );

-- ============================================================
-- INVITATIONS
-- ============================================================

-- Org admins can manage invitations
CREATE POLICY "invitations_select_admin"
  ON public.invitations FOR SELECT
  TO authenticated
  USING (public.authorize('org_admin'::public.app_role, org_id));

CREATE POLICY "invitations_insert_admin"
  ON public.invitations FOR INSERT
  TO authenticated
  WITH CHECK (
    public.authorize('org_admin'::public.app_role, org_id)
    AND invited_by = auth.uid()
  );

CREATE POLICY "invitations_update_admin"
  ON public.invitations FOR UPDATE
  TO authenticated
  USING (public.authorize('org_admin'::public.app_role, org_id))
  WITH CHECK (public.authorize('org_admin'::public.app_role, org_id));

CREATE POLICY "invitations_delete_admin"
  ON public.invitations FOR DELETE
  TO authenticated
  USING (public.authorize('org_admin'::public.app_role, org_id));

-- Users can also view invitations sent to their email (for acceptance)
CREATE POLICY "invitations_select_own_email"
  ON public.invitations FOR SELECT
  TO authenticated
  USING (
    email = (SELECT email FROM auth.users WHERE id = auth.uid())
    AND status = 'pending'
    AND expires_at > now()
  );

-- ============================================================
-- NOTIFICATIONS
-- ============================================================

-- Users can only see their own notifications
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Users can mark their own notifications as read
CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Users can delete their own notifications
CREATE POLICY "notifications_delete_own"
  ON public.notifications FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- System inserts notifications (service role bypasses RLS)
-- No INSERT policy for authenticated = only service role can create

-- ============================================================
-- AUDIT LOGS (immutable — no UPDATE/DELETE for anyone)
-- ============================================================

-- Org admins can view audit logs
CREATE POLICY "audit_logs_select_admin"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (public.authorize('org_admin'::public.app_role, org_id));

-- Inserts happen via service role (trigger with SECURITY DEFINER)
-- No INSERT/UPDATE/DELETE policies = immutable for regular users
