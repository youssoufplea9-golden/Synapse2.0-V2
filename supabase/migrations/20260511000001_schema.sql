-- ============================================================
-- SYNAPSE — Migration 001: Core Schema
-- Enterprise Multi-Tenant Project Management Platform
-- ============================================================
-- This migration creates the foundational schema including:
--   - Custom enum types for roles, statuses, priorities
--   - All core tables with proper constraints
--   - Performance indexes
--   - Utility functions (updated_at trigger)
-- ============================================================

-- ------------------------------------------------------------
-- 0. EXTENSIONS
-- ------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";      -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "citext";         -- case-insensitive text for emails/slugs

-- ------------------------------------------------------------
-- 1. ENUM TYPES
-- ------------------------------------------------------------
CREATE TYPE public.app_role AS ENUM (
  'super_admin',
  'org_admin',
  'manager',
  'member',
  'guest'
);

CREATE TYPE public.task_status AS ENUM (
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'done',
  'cancelled'
);

CREATE TYPE public.task_priority AS ENUM (
  'none',
  'low',
  'medium',
  'high',
  'urgent'
);

CREATE TYPE public.invitation_status AS ENUM (
  'pending',
  'accepted',
  'declined',
  'expired'
);

CREATE TYPE public.project_status AS ENUM (
  'active',
  'paused',
  'completed',
  'archived'
);

CREATE TYPE public.sprint_status AS ENUM (
  'planning',
  'active',
  'completed',
  'cancelled'
);

-- ------------------------------------------------------------
-- 2. UTILITY FUNCTIONS
-- ------------------------------------------------------------

-- Auto-update `updated_at` on row modification
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- 3. CORE TABLES
-- ------------------------------------------------------------

-- 3.1 PROFILES (extends auth.users)
CREATE TABLE public.profiles (
  id                uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name         text,
  email             citext,
  avatar_url        text,
  bio               text,
  timezone          text NOT NULL DEFAULT 'UTC',
  is_platform_admin boolean NOT NULL DEFAULT false,
  onboarding_completed boolean NOT NULL DEFAULT false,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.profiles IS 'Extended user profiles linked 1:1 with auth.users';
COMMENT ON COLUMN public.profiles.is_platform_admin IS 'Global super-admin flag — grants platform-wide access';

-- 3.2 ORGANIZATIONS (multi-tenant root)
CREATE TABLE public.organizations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name              text NOT NULL,
  slug              citext NOT NULL UNIQUE,
  logo_url          text,
  billing_email     citext,
  metadata          jsonb DEFAULT '{}'::jsonb,
  created_by        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,

  CONSTRAINT organizations_name_length CHECK (char_length(name) >= 2 AND char_length(name) <= 100),
  CONSTRAINT organizations_slug_format CHECK (slug ~ '^[a-z0-9][a-z0-9-]{0,38}[a-z0-9]$')
);

COMMENT ON TABLE public.organizations IS 'Top-level tenant boundary — all data is scoped to an org';

-- 3.3 ORGANIZATION MEMBERS (junction with role)
CREATE TABLE public.organization_members (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role              public.app_role NOT NULL DEFAULT 'member',
  joined_at         timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT org_members_unique UNIQUE (org_id, user_id)
);

COMMENT ON TABLE public.organization_members IS 'Maps users to orgs with their RBAC role';

-- 3.4 TEAMS (sub-groups within an org)
CREATE TABLE public.teams (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name              text NOT NULL,
  description       text,
  identifier        citext NOT NULL,
  created_by        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,

  CONSTRAINT teams_identifier_unique UNIQUE (org_id, identifier),
  CONSTRAINT teams_identifier_format CHECK (identifier ~ '^[A-Z][A-Z0-9]{1,5}$'),
  CONSTRAINT teams_name_length CHECK (char_length(name) >= 1 AND char_length(name) <= 100)
);

-- 3.5 TEAM MEMBERS
CREATE TABLE public.team_members (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id           uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  added_at          timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT team_members_unique UNIQUE (team_id, user_id)
);

-- 3.6 PROJECTS
CREATE TABLE public.projects (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  team_id           uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  name              text NOT NULL,
  description       text,
  identifier        citext NOT NULL,
  status            public.project_status NOT NULL DEFAULT 'active',
  lead_id           uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  task_counter      integer NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,

  CONSTRAINT projects_identifier_unique UNIQUE (org_id, identifier),
  CONSTRAINT projects_identifier_format CHECK (identifier ~ '^[A-Z][A-Z0-9]{1,5}$'),
  CONSTRAINT projects_name_length CHECK (char_length(name) >= 1 AND char_length(name) <= 200)
);

COMMENT ON COLUMN public.projects.task_counter IS 'Atomic counter for generating sequential task identifiers (e.g., SYN-42)';

-- 3.7 LABELS (org-scoped, reusable across projects)
CREATE TABLE public.labels (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name              text NOT NULL,
  color             text NOT NULL DEFAULT '#6B7280',
  created_at        timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT labels_unique_per_org UNIQUE (org_id, name),
  CONSTRAINT labels_color_format CHECK (color ~ '^#[0-9a-fA-F]{6}$')
);

-- 3.8 SPRINTS
CREATE TABLE public.sprints (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id        uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  org_id            uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name              text NOT NULL,
  goal              text,
  start_date        date,
  end_date          date,
  status            public.sprint_status NOT NULL DEFAULT 'planning',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT sprints_date_order CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

-- 3.9 TASKS (core work item)
CREATE TABLE public.tasks (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id        uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  org_id            uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  sprint_id         uuid REFERENCES public.sprints(id) ON DELETE SET NULL,
  parent_task_id    uuid REFERENCES public.tasks(id) ON DELETE SET NULL,
  identifier        text,           -- auto-generated, e.g. "SYN-42"
  title             text NOT NULL,
  description       text,
  status            public.task_status NOT NULL DEFAULT 'backlog',
  priority          public.task_priority NOT NULL DEFAULT 'none',
  assignee_id       uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reporter_id       uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  position          integer NOT NULL DEFAULT 0,
  estimated_points  smallint,
  due_date          date,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT tasks_title_length CHECK (char_length(title) >= 1 AND char_length(title) <= 500),
  CONSTRAINT tasks_points_positive CHECK (estimated_points IS NULL OR estimated_points >= 0),
  CONSTRAINT tasks_no_self_parent CHECK (parent_task_id IS DISTINCT FROM id)
);

COMMENT ON COLUMN public.tasks.position IS 'Sort order within a status column for Kanban board rendering';
COMMENT ON COLUMN public.tasks.identifier IS 'Human-readable identifier auto-generated from project prefix + counter';

-- 3.10 TASK LABELS (many-to-many junction)
CREATE TABLE public.task_labels (
  task_id           uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  label_id          uuid NOT NULL REFERENCES public.labels(id) ON DELETE CASCADE,
  assigned_at       timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (task_id, label_id)
);

-- 3.11 TASK COMMENTS
CREATE TABLE public.task_comments (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id           uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  org_id            uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  author_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content           text NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT comments_content_not_empty CHECK (char_length(trim(content)) > 0)
);

-- 3.12 INVITATIONS
CREATE TABLE public.invitations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email             citext NOT NULL,
  role              public.app_role NOT NULL DEFAULT 'member',
  invited_by        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status            public.invitation_status NOT NULL DEFAULT 'pending',
  token             uuid NOT NULL DEFAULT gen_random_uuid(),
  expires_at        timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  created_at        timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT invitations_role_check CHECK (role NOT IN ('super_admin')),
  CONSTRAINT invitations_active_unique UNIQUE (org_id, email, status)
);

COMMENT ON COLUMN public.invitations.token IS 'Unique token sent in invitation email for secure acceptance';

-- 3.13 NOTIFICATIONS
CREATE TABLE public.notifications (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id            uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  type              text NOT NULL,
  title             text NOT NULL,
  body              text,
  data              jsonb DEFAULT '{}'::jsonb,
  read_at           timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);

-- 3.14 AUDIT LOGS (append-only, immutable)
CREATE TABLE public.audit_logs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  actor_id          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action            text NOT NULL,
  entity_type       text NOT NULL,
  entity_id         uuid,
  old_data          jsonb,
  new_data          jsonb,
  ip_address        inet,
  user_agent        text,
  created_at        timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.audit_logs IS 'Immutable audit trail — no UPDATE or DELETE allowed via RLS';

-- ------------------------------------------------------------
-- 4. INDEXES
-- ------------------------------------------------------------

-- Profiles
CREATE INDEX idx_profiles_email ON public.profiles (email);

-- Organizations
CREATE INDEX idx_organizations_created_by ON public.organizations (created_by);
CREATE INDEX idx_organizations_deleted_at ON public.organizations (deleted_at) WHERE deleted_at IS NULL;

-- Organization Members
CREATE INDEX idx_org_members_user_id ON public.organization_members (user_id);
CREATE INDEX idx_org_members_org_id ON public.organization_members (org_id);
CREATE INDEX idx_org_members_role ON public.organization_members (org_id, role);

-- Teams
CREATE INDEX idx_teams_org_id ON public.teams (org_id);

-- Team Members
CREATE INDEX idx_team_members_user_id ON public.team_members (user_id);

-- Projects
CREATE INDEX idx_projects_org_id ON public.projects (org_id);
CREATE INDEX idx_projects_team_id ON public.projects (team_id);
CREATE INDEX idx_projects_lead_id ON public.projects (lead_id);
CREATE INDEX idx_projects_status ON public.projects (org_id, status) WHERE deleted_at IS NULL;

-- Sprints
CREATE INDEX idx_sprints_project_id ON public.sprints (project_id);
CREATE INDEX idx_sprints_org_id ON public.sprints (org_id);
CREATE INDEX idx_sprints_status ON public.sprints (project_id, status);

-- Tasks
CREATE INDEX idx_tasks_project_id ON public.tasks (project_id);
CREATE INDEX idx_tasks_org_id ON public.tasks (org_id);
CREATE INDEX idx_tasks_sprint_id ON public.tasks (sprint_id);
CREATE INDEX idx_tasks_assignee_id ON public.tasks (assignee_id);
CREATE INDEX idx_tasks_reporter_id ON public.tasks (reporter_id);
CREATE INDEX idx_tasks_parent_id ON public.tasks (parent_task_id);
CREATE INDEX idx_tasks_status ON public.tasks (project_id, status);
CREATE INDEX idx_tasks_board_order ON public.tasks (project_id, status, position);
CREATE INDEX idx_tasks_active ON public.tasks (project_id, status) WHERE status NOT IN ('done', 'cancelled');
CREATE INDEX idx_tasks_identifier ON public.tasks (identifier);

-- Task Labels
CREATE INDEX idx_task_labels_label_id ON public.task_labels (label_id);

-- Task Comments
CREATE INDEX idx_task_comments_task_id ON public.task_comments (task_id);
CREATE INDEX idx_task_comments_author_id ON public.task_comments (author_id);

-- Invitations
CREATE UNIQUE INDEX idx_invitations_token ON public.invitations (token);
CREATE INDEX idx_invitations_email ON public.invitations (email);
CREATE INDEX idx_invitations_org_status ON public.invitations (org_id, status);

-- Notifications
CREATE INDEX idx_notifications_user_id ON public.notifications (user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON public.notifications (user_id) WHERE read_at IS NULL;

-- Audit Logs
CREATE INDEX idx_audit_logs_org_id ON public.audit_logs (org_id, created_at DESC);
CREATE INDEX idx_audit_logs_actor_id ON public.audit_logs (actor_id);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs (entity_type, entity_id);
CREATE INDEX idx_audit_logs_data ON public.audit_logs USING gin (new_data jsonb_path_ops);

-- ------------------------------------------------------------
-- 5. ENABLE RLS ON ALL TABLES
-- (Policies defined in 003_rls_policies.sql)
-- ------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.labels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sprints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_labels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
