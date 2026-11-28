-- ============================================================
-- SYNAPSE — Seed Data (Local Development Only)
-- ============================================================
-- Creates test users, organizations, teams, projects, sprints,
-- tasks, labels, and sample data for local development.
--
-- Users created (all passwords: "password123"):
--   - admin@synapse.dev   (Platform Super Admin)
--   - alice@synapse.dev   (Org Admin @ Acme Corp)
--   - bob@synapse.dev     (Manager @ Acme Corp)
--   - carol@synapse.dev   (Member @ Acme Corp)
--   - dave@synapse.dev    (Guest @ Acme Corp, Member @ Startup Inc)
-- ============================================================

-- Fixed UUIDs for deterministic seeding
DO $$
DECLARE
  admin_id  uuid := '00000000-0000-0000-0000-000000000001';
  alice_id  uuid := '00000000-0000-0000-0000-000000000002';
  bob_id    uuid := '00000000-0000-0000-0000-000000000003';
  carol_id  uuid := '00000000-0000-0000-0000-000000000004';
  dave_id   uuid := '00000000-0000-0000-0000-000000000005';

  acme_id   uuid := '10000000-0000-0000-0000-000000000001';
  startup_id uuid := '10000000-0000-0000-0000-000000000002';

  eng_team_id uuid := '20000000-0000-0000-0000-000000000001';
  design_team_id uuid := '20000000-0000-0000-0000-000000000002';
  ops_team_id uuid := '20000000-0000-0000-0000-000000000003';

  platform_proj_id uuid := '30000000-0000-0000-0000-000000000001';
  mobile_proj_id   uuid := '30000000-0000-0000-0000-000000000002';
  mvp_proj_id      uuid := '30000000-0000-0000-0000-000000000003';

  sprint1_id uuid := '40000000-0000-0000-0000-000000000001';
  sprint2_id uuid := '40000000-0000-0000-0000-000000000002';

  label_bug_id     uuid := '50000000-0000-0000-0000-000000000001';
  label_feature_id uuid := '50000000-0000-0000-0000-000000000002';
  label_ux_id      uuid := '50000000-0000-0000-0000-000000000003';
  label_infra_id   uuid := '50000000-0000-0000-0000-000000000004';
  label_p0_id      uuid := '50000000-0000-0000-0000-000000000005';
BEGIN

  -- --------------------------------------------------------
  -- 1. CREATE AUTH USERS
  -- --------------------------------------------------------
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  VALUES
    (admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'admin@synapse.dev', crypt('password123', gen_salt('bf')), now(),
     '{"full_name": "Platform Admin"}'::jsonb, '{"provider": "email", "providers": ["email"]}'::jsonb,
     now(), now()),

    (alice_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'alice@synapse.dev', crypt('password123', gen_salt('bf')), now(),
     '{"full_name": "Alice Johnson"}'::jsonb, '{"provider": "email", "providers": ["email"]}'::jsonb,
     now(), now()),

    (bob_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'bob@synapse.dev', crypt('password123', gen_salt('bf')), now(),
     '{"full_name": "Bob Smith"}'::jsonb, '{"provider": "email", "providers": ["email"]}'::jsonb,
     now(), now()),

    (carol_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'carol@synapse.dev', crypt('password123', gen_salt('bf')), now(),
     '{"full_name": "Carol Davis"}'::jsonb, '{"provider": "email", "providers": ["email"]}'::jsonb,
     now(), now()),

    (dave_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'dave@synapse.dev', crypt('password123', gen_salt('bf')), now(),
     '{"full_name": "Dave Wilson"}'::jsonb, '{"provider": "email", "providers": ["email"]}'::jsonb,
     now(), now());

  -- Identities (required for Supabase Auth to work)
  INSERT INTO auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  VALUES
    (admin_id, admin_id, 'admin@synapse.dev', 'email', jsonb_build_object('sub', admin_id, 'email', 'admin@synapse.dev'), now(), now(), now()),
    (alice_id, alice_id, 'alice@synapse.dev', 'email', jsonb_build_object('sub', alice_id, 'email', 'alice@synapse.dev'), now(), now(), now()),
    (bob_id, bob_id, 'bob@synapse.dev', 'email', jsonb_build_object('sub', bob_id, 'email', 'bob@synapse.dev'), now(), now(), now()),
    (carol_id, carol_id, 'carol@synapse.dev', 'email', jsonb_build_object('sub', carol_id, 'email', 'carol@synapse.dev'), now(), now(), now()),
    (dave_id, dave_id, 'dave@synapse.dev', 'email', jsonb_build_object('sub', dave_id, 'email', 'dave@synapse.dev'), now(), now(), now());

  -- Note: The handle_new_user trigger creates profiles automatically.
  -- We update the admin to be a platform admin after creation.
  UPDATE public.profiles SET is_platform_admin = true WHERE id = admin_id;

  -- --------------------------------------------------------
  -- 2. CREATE ORGANIZATIONS
  -- --------------------------------------------------------
  INSERT INTO public.organizations (id, name, slug, logo_url, billing_email, created_by)
  VALUES
    (acme_id, 'Acme Corporation', 'acme-corp', NULL, 'billing@acme.dev', alice_id),
    (startup_id, 'Startup Inc', 'startup-inc', NULL, 'billing@startup.dev', dave_id);

  -- --------------------------------------------------------
  -- 3. ORGANIZATION MEMBERSHIPS
  -- --------------------------------------------------------
  INSERT INTO public.organization_members (org_id, user_id, role)
  VALUES
    -- Acme Corp members
    (acme_id, admin_id, 'org_admin'),
    (acme_id, alice_id, 'org_admin'),
    (acme_id, bob_id,   'manager'),
    (acme_id, carol_id, 'member'),
    (acme_id, dave_id,  'guest'),
    -- Startup Inc members
    (startup_id, dave_id, 'org_admin'),
    (startup_id, carol_id, 'member');

  -- --------------------------------------------------------
  -- 4. TEAMS
  -- --------------------------------------------------------
  INSERT INTO public.teams (id, org_id, name, description, identifier, created_by)
  VALUES
    (eng_team_id, acme_id, 'Engineering', 'Core platform engineering team', 'ENG', alice_id),
    (design_team_id, acme_id, 'Design', 'Product design and UX', 'DSN', alice_id),
    (ops_team_id, acme_id, 'Operations', 'DevOps and infrastructure', 'OPS', bob_id);

  -- --------------------------------------------------------
  -- 5. TEAM MEMBERS
  -- --------------------------------------------------------
  INSERT INTO public.team_members (team_id, user_id)
  VALUES
    (eng_team_id, alice_id),
    (eng_team_id, bob_id),
    (eng_team_id, carol_id),
    (design_team_id, alice_id),
    (design_team_id, carol_id),
    (ops_team_id, bob_id);

  -- --------------------------------------------------------
  -- 6. PROJECTS
  -- --------------------------------------------------------
  INSERT INTO public.projects (id, org_id, team_id, name, description, identifier, status, lead_id, created_by)
  VALUES
    (platform_proj_id, acme_id, eng_team_id,
     'Synapse Platform', 'Core platform development for the Synapse collaboration tool',
     'SYN', 'active', alice_id, alice_id),

    (mobile_proj_id, acme_id, design_team_id,
     'Mobile App', 'Native mobile application for iOS and Android',
     'MOB', 'active', carol_id, alice_id),

    (mvp_proj_id, startup_id, NULL,
     'MVP Launch', 'Minimum viable product for initial launch',
     'MVP', 'active', dave_id, dave_id);

  -- --------------------------------------------------------
  -- 7. LABELS
  -- --------------------------------------------------------
  INSERT INTO public.labels (id, org_id, name, color)
  VALUES
    (label_bug_id,     acme_id, 'Bug',          '#EF4444'),
    (label_feature_id, acme_id, 'Feature',      '#3B82F6'),
    (label_ux_id,      acme_id, 'UX',           '#8B5CF6'),
    (label_infra_id,   acme_id, 'Infrastructure','#F59E0B'),
    (label_p0_id,      acme_id, 'P0 - Critical','#DC2626');

  -- --------------------------------------------------------
  -- 8. SPRINTS
  -- --------------------------------------------------------
  INSERT INTO public.sprints (id, project_id, org_id, name, goal, start_date, end_date, status)
  VALUES
    (sprint1_id, platform_proj_id, acme_id,
     'Sprint 1 - Foundation', 'Set up database schema, auth, and core infrastructure',
     '2026-05-11', '2026-05-25', 'active'),

    (sprint2_id, platform_proj_id, acme_id,
     'Sprint 2 - Core Features', 'Implement project management, Kanban board, and realtime sync',
     '2026-05-26', '2026-06-08', 'planning');

  -- --------------------------------------------------------
  -- 9. TASKS
  -- --------------------------------------------------------
  -- Note: The generate_task_identifier trigger auto-sets `identifier` and `org_id`

  INSERT INTO public.tasks (project_id, sprint_id, title, description, status, priority, assignee_id, reporter_id, position)
  VALUES
    -- Sprint 1 tasks
    (platform_proj_id, sprint1_id,
     'Design database schema',
     'Create the PostgreSQL schema with all tables, indexes, RLS policies, and triggers for the multi-tenant architecture.',
     'done', 'urgent', alice_id, alice_id, 0),

    (platform_proj_id, sprint1_id,
     'Implement RBAC system',
     'Build role-based access control with custom JWT claims, PostgreSQL functions, and row-level security policies.',
     'in_review', 'high', bob_id, alice_id, 1),

    (platform_proj_id, sprint1_id,
     'Set up CI/CD pipeline',
     'Configure GitHub Actions with automated testing, Docker image builds, and SSH deployment to VPS.',
     'in_progress', 'high', bob_id, bob_id, 2),

    (platform_proj_id, sprint1_id,
     'Implement authentication flows',
     'Set up email/password, magic links, MFA/TOTP, and WebAuthn authentication with Supabase Auth.',
     'todo', 'high', carol_id, alice_id, 3),

    (platform_proj_id, sprint1_id,
     'Configure Nginx reverse proxy',
     'Set up Nginx with SSL termination, rate limiting, security headers, and WebSocket support.',
     'todo', 'medium', bob_id, bob_id, 4),

    -- Sprint 2 tasks
    (platform_proj_id, sprint2_id,
     'Build Kanban board component',
     'Implement drag-and-drop Kanban board with optimistic updates and realtime sync via Supabase Realtime.',
     'backlog', 'high', carol_id, alice_id, 0),

    (platform_proj_id, sprint2_id,
     'Implement AI task summarization',
     'Integrate Vercel AI SDK for streaming task summaries and sprint planning suggestions.',
     'backlog', 'medium', alice_id, alice_id, 1),

    -- Backlog (no sprint)
    (platform_proj_id, NULL,
     'Add dark mode support',
     'Implement system-aware dark mode with manual toggle using Tailwind CSS dark classes.',
     'backlog', 'low', NULL, carol_id, 0),

    (platform_proj_id, NULL,
     'Performance audit',
     'Run Lighthouse, analyze bundle size, and optimize critical rendering path.',
     'backlog', 'low', NULL, bob_id, 1),

    -- Mobile project tasks
    (mobile_proj_id, NULL,
     'Design mobile navigation',
     'Create bottom tab navigation with gesture support for iOS and Android.',
     'todo', 'high', carol_id, carol_id, 0),

    (mobile_proj_id, NULL,
     'Implement push notifications',
     'Set up push notification infrastructure for task assignments and comments.',
     'backlog', 'medium', NULL, carol_id, 1);

  -- --------------------------------------------------------
  -- 10. TASK LABELS
  -- --------------------------------------------------------
  -- We need to look up task IDs by their generated identifiers
  INSERT INTO public.task_labels (task_id, label_id)
  SELECT t.id, label_infra_id FROM public.tasks t WHERE t.identifier = 'SYN-1'
  UNION ALL
  SELECT t.id, label_feature_id FROM public.tasks t WHERE t.identifier = 'SYN-2'
  UNION ALL
  SELECT t.id, label_infra_id FROM public.tasks t WHERE t.identifier = 'SYN-3'
  UNION ALL
  SELECT t.id, label_feature_id FROM public.tasks t WHERE t.identifier = 'SYN-4'
  UNION ALL
  SELECT t.id, label_infra_id FROM public.tasks t WHERE t.identifier = 'SYN-5'
  UNION ALL
  SELECT t.id, label_feature_id FROM public.tasks t WHERE t.identifier = 'SYN-6'
  UNION ALL
  SELECT t.id, label_ux_id FROM public.tasks t WHERE t.identifier = 'SYN-6'
  UNION ALL
  SELECT t.id, label_bug_id FROM public.tasks t WHERE t.identifier = 'SYN-9';

  -- --------------------------------------------------------
  -- 11. SAMPLE COMMENTS
  -- --------------------------------------------------------
  INSERT INTO public.task_comments (task_id, author_id, content)
  SELECT t.id, alice_id, 'Schema design is complete. All 14 tables with proper constraints, indexes, and RLS policies. Ready for review.'
  FROM public.tasks t WHERE t.identifier = 'SYN-1'
  UNION ALL
  SELECT t.id, bob_id, 'RBAC functions look solid. The JWT claim injection pattern is clean. One question — should we force a token refresh after role changes or wait for natural expiry?'
  FROM public.tasks t WHERE t.identifier = 'SYN-2'
  UNION ALL
  SELECT t.id, alice_id, 'Good catch. We should force a refresh on the client side immediately after role changes. Added to the implementation notes.'
  FROM public.tasks t WHERE t.identifier = 'SYN-2';

  -- --------------------------------------------------------
  -- 12. SAMPLE NOTIFICATION
  -- --------------------------------------------------------
  INSERT INTO public.notifications (user_id, org_id, type, title, body, data)
  VALUES
    (carol_id, acme_id, 'task_assigned', 'You were assigned a task',
     'Alice assigned you to "Implement authentication flows" in Synapse Platform.',
     jsonb_build_object('task_identifier', 'SYN-4', 'project_id', platform_proj_id));

  RAISE NOTICE '✅ Seed data created successfully!';
  RAISE NOTICE '   Users: admin@synapse.dev, alice@synapse.dev, bob@synapse.dev, carol@synapse.dev, dave@synapse.dev';
  RAISE NOTICE '   Password for all: password123';
  RAISE NOTICE '   Orgs: Acme Corporation (acme-corp), Startup Inc (startup-inc)';
END;
$$;
