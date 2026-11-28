# Synapse — Database Architecture

## Overview

Synapse uses a **multi-tenant PostgreSQL** schema running on Supabase. Every row of application data is scoped to an organization (tenant), and access is enforced at the database level via **Row Level Security (RLS)** policies backed by **JWT custom claims**.

---

## Entity Relationship Diagram

```
┌──────────────────┐
│   auth.users     │──────────────────┐
└────────┬─────────┘                  │
         │ 1:1                        │
┌────────▼─────────┐                  │
│    profiles       │                  │
│ · is_platform_admin                  │
│ · full_name       │                  │
│ · avatar_url      │                  │
└────────┬─────────┘                  │
         │ 1:N                        │
┌────────▼──────────────────┐         │
│  organization_members     │         │
│ · role (app_role ENUM)    │◄────────┘
│ · org_id                  │
└────────┬──────────────────┘
         │ N:1
┌────────▼─────────┐    1:N    ┌────────────────┐
│  organizations    │──────────►│     teams       │
│ · name, slug      │          │ · identifier    │
│ · billing_email   │          └────────┬────────┘
│ · metadata (JSONB)│                   │ 1:N
└────────┬─────────┘          ┌────────▼────────┐
         │ 1:N                │  team_members    │
         │                    └─────────────────┘
┌────────▼─────────┐
│    projects       │    1:N    ┌────────────────┐
│ · identifier      │──────────►│    sprints      │
│ · task_counter    │          │ · status, dates │
│ · lead_id         │          └─────────────────┘
└────────┬─────────┘
         │ 1:N
┌────────▼─────────┐    N:N    ┌────────────────┐
│     tasks         │──────────►│  task_labels    │──► labels
│ · identifier      │          └────────────────┘
│ · status, priority│    1:N    ┌────────────────┐
│ · position        │──────────►│ task_comments   │
│ · parent_task_id  │          └────────────────┘
└──────────────────┘

Also: invitations, notifications, audit_logs
```

---

## Security Architecture

### Authentication Flow

```
User Login → Supabase Auth → JWT Issued
                                │
                          ┌─────▼─────┐
                          │ JWT Claims │
                          │ app_metadata:
                          │   org_roles: {
                          │     "uuid1": "org_admin",
                          │     "uuid2": "member"
                          │   }
                          │   is_super_admin: false
                          └─────┬─────┘
                                │
                          ┌─────▼─────┐
                          │ RLS Policy │
                          │ authorize( │
                          │   role,    │
                          │   org_id)  │
                          └─────┬─────┘
                                │
                          ┌─────▼─────┐
                          │ Data      │
                          │ Returned  │
                          └───────────┘
```

### Role Hierarchy

| Weight | Role | Capabilities |
|--------|------|-------------|
| 100 | `super_admin` | Full platform access, bypasses all org-level checks |
| 80 | `org_admin` | Manage org settings, members, billing, invitations |
| 60 | `manager` | Manage projects, teams, sprints, assign tasks |
| 40 | `member` | Create/edit tasks, add comments, view all org data |
| 20 | `guest` | Read-only access to shared projects and tasks |

### JWT Claim Injection

When `organization_members` rows are INSERT/UPDATE/DELETE'd:

1. The `handle_org_member_change()` trigger fires
2. It calls `compute_user_claims()` to aggregate all org memberships
3. The result is written to `auth.users.raw_app_meta_data`
4. On next JWT refresh, the claims appear in `auth.jwt() -> 'app_metadata'`
5. All RLS policies use `authorize(role, org_id)` which reads these claims

### RLS Policy Summary

| Table | SELECT | INSERT | UPDATE | DELETE |
|-------|--------|--------|--------|--------|
| profiles | All auth users | Trigger only | Own only | ✗ |
| organizations | Members | Creator | org_admin+ | super_admin |
| organization_members | Co-members | org_admin+ | org_admin+ | org_admin+ |
| teams | Org members | manager+ | manager+ | org_admin+ |
| team_members | Org members | manager+ | — | manager+ |
| projects | Org members | manager+ | manager+/lead | org_admin+ |
| tasks | Org members | member+ | assignee/reporter/manager+ | manager+ |
| task_comments | Org members | member+ (own) | Own only | Own/manager+ |
| sprints | Org members | manager+ | manager+ | org_admin+ |
| labels | Org members | manager+ | manager+ | org_admin+ |
| invitations | org_admin+ | org_admin+ | org_admin+ | org_admin+ |
| notifications | Own only | Service role | Own (mark read) | Own |
| audit_logs | org_admin+ | Service role | ✗ | ✗ |

---

## Performance Indexes

- **Board rendering**: `idx_tasks_board_order` on `(project_id, status, position)` — optimal for Kanban queries
- **Active tasks**: `idx_tasks_active` partial index excluding done/cancelled tasks — reduces index size
- **Unread notifications**: `idx_notifications_unread` partial index on `user_id WHERE read_at IS NULL`
- **Audit search**: GIN index on `audit_logs.new_data` for JSONB containment queries
- **Invitation lookup**: Unique index on `token` for O(1) acceptance

---

## Key Design Decisions

1. **Denormalized `org_id`**: Tasks, sprints, and comments carry `org_id` (auto-populated by triggers) to avoid expensive JOINs in RLS policies.

2. **Atomic task identifiers**: `projects.task_counter` is incremented via `UPDATE ... RETURNING` which acquires a row-level lock, preventing duplicates under concurrent inserts.

3. **Soft deletes**: Organizations, teams, and projects use `deleted_at` timestamps. RLS policies filter these automatically with `AND deleted_at IS NULL`.

4. **Immutable audit logs**: No UPDATE/DELETE RLS policies exist for `audit_logs`. The table is append-only by design.

5. **SECURITY DEFINER functions**: `create_organization()` and `accept_invitation()` bypass RLS to solve bootstrapping problems (e.g., creating an org requires adding a member before the user has any role).

---

## Local Development

```bash
# Install Supabase CLI
npm install -g supabase

# Start local Supabase (Docker required)
cd synapse
supabase init   # only if supabase/ doesn't exist
supabase start

# Run migrations and seed
supabase db reset

# Access
# Studio:  http://127.0.0.1:54323
# API:     http://127.0.0.1:54321
# DB:      postgresql://postgres:postgres@127.0.0.1:54322/postgres
```

### Test Users

| Email | Password | Role |
|-------|----------|------|
| admin@synapse.dev | password123 | Platform Super Admin |
| alice@synapse.dev | password123 | Org Admin @ Acme Corp |
| bob@synapse.dev | password123 | Manager @ Acme Corp |
| carol@synapse.dev | password123 | Member @ Acme Corp |
| dave@synapse.dev | password123 | Guest @ Acme, Admin @ Startup |
