# 06 — Database ERD

The ERD is based on the Supabase migrations, including the MRI analysis migration. `auth.users` is Supabase-managed. MRI scan files live in the private `mri-scans` Storage bucket; `storage_path` is a path reference, not a relational foreign key.

```mermaid
erDiagram
    AUTH_USERS {
        uuid id PK
    }
    PROFILES {
        uuid id PK, FK
        text full_name
        citext email
        text avatar_url
        text bio
        text timezone
        boolean is_platform_admin
        boolean onboarding_completed
        timestamptz created_at
        timestamptz updated_at
    }
    ORGANIZATIONS {
        uuid id PK
        text name
        citext slug UK
        text logo_url
        citext billing_email
        jsonb metadata
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    ORGANIZATION_MEMBERS {
        uuid id PK
        uuid org_id FK
        uuid user_id FK
        app_role role
        timestamptz joined_at
    }
    TEAMS {
        uuid id PK
        uuid org_id FK
        text name
        text description
        citext identifier
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    TEAM_MEMBERS {
        uuid id PK
        uuid team_id FK
        uuid user_id FK
        timestamptz added_at
    }
    PROJECTS {
        uuid id PK
        uuid org_id FK
        uuid team_id FK
        text name
        text description
        citext identifier
        project_status status
        uuid lead_id FK
        uuid created_by FK
        integer task_counter
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    LABELS {
        uuid id PK
        uuid org_id FK
        text name
        text color
        timestamptz created_at
    }
    SPRINTS {
        uuid id PK
        uuid project_id FK
        uuid org_id FK
        text name
        text goal
        date start_date
        date end_date
        sprint_status status
        timestamptz created_at
        timestamptz updated_at
    }
    TASKS {
        uuid id PK
        uuid project_id FK
        uuid org_id FK
        uuid sprint_id FK
        uuid parent_task_id FK
        text identifier
        text title
        text description
        task_status status
        task_priority priority
        uuid assignee_id FK
        uuid reporter_id FK
        integer position
        smallint estimated_points
        date due_date
        timestamptz created_at
        timestamptz updated_at
    }
    TASK_LABELS {
        uuid task_id PK, FK
        uuid label_id PK, FK
        timestamptz assigned_at
    }
    TASK_COMMENTS {
        uuid id PK
        uuid task_id FK
        uuid org_id FK
        uuid author_id FK
        text content
        timestamptz created_at
        timestamptz updated_at
    }
    INVITATIONS {
        uuid id PK
        uuid org_id FK
        citext email
        app_role role
        uuid invited_by FK
        invitation_status status
        uuid token UK
        timestamptz expires_at
        timestamptz created_at
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        uuid org_id FK
        text type
        text title
        text body
        jsonb data
        timestamptz read_at
        timestamptz created_at
    }
    AUDIT_LOGS {
        uuid id PK
        uuid org_id FK
        uuid actor_id FK
        text action
        text entity_type
        uuid entity_id
        jsonb old_data
        jsonb new_data
        inet ip_address
        text user_agent
        timestamptz created_at
    }
    MRI_ANALYSES {
        uuid id PK
        uuid org_id FK
        uuid user_id FK
        text file_name
        text file_format
        text storage_path UK
        bigint file_size
        text status
        jsonb result
        jsonb metadata
        text error_message
        text model_version
        timestamptz completed_at
        timestamptz created_at
        timestamptz updated_at
    }

    AUTH_USERS ||--o| PROFILES : "profile for"
    AUTH_USERS o|--o{ ORGANIZATIONS : "creates"
    ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : "has members"
    AUTH_USERS ||--o{ ORGANIZATION_MEMBERS : "joins"
    ORGANIZATIONS ||--o{ TEAMS : "has"
    AUTH_USERS o|--o{ TEAMS : "creates"
    TEAMS ||--o{ TEAM_MEMBERS : "has members"
    AUTH_USERS ||--o{ TEAM_MEMBERS : "joins"
    ORGANIZATIONS ||--o{ PROJECTS : "owns"
    TEAMS o|--o{ PROJECTS : "optionally assigned"
    AUTH_USERS o|--o{ PROJECTS : "leads"
    AUTH_USERS o|--o{ PROJECTS : "creates"
    ORGANIZATIONS ||--o{ LABELS : "defines"
    PROJECTS ||--o{ SPRINTS : "contains"
    ORGANIZATIONS ||--o{ SPRINTS : "scopes"
    PROJECTS ||--o{ TASKS : "contains"
    ORGANIZATIONS ||--o{ TASKS : "scopes"
    SPRINTS o|--o{ TASKS : "optionally contains"
    TASKS o|--o{ TASKS : "parent and subtasks"
    AUTH_USERS o|--o{ TASKS : "assignee"
    AUTH_USERS o|--o{ TASKS : "reporter"
    TASKS ||--o{ TASK_LABELS : "tagged with"
    LABELS ||--o{ TASK_LABELS : "applied to"
    TASKS ||--o{ TASK_COMMENTS : "has"
    ORGANIZATIONS ||--o{ TASK_COMMENTS : "scopes"
    AUTH_USERS ||--o{ TASK_COMMENTS : "authors"
    ORGANIZATIONS ||--o{ INVITATIONS : "issues"
    AUTH_USERS ||--o{ INVITATIONS : "invites"
    AUTH_USERS ||--o{ NOTIFICATIONS : "receives"
    ORGANIZATIONS o|--o{ NOTIFICATIONS : "optional scope"
    ORGANIZATIONS o|--o{ AUDIT_LOGS : "optional scope"
    AUTH_USERS o|--o{ AUDIT_LOGS : "optional actor"
    ORGANIZATIONS ||--o{ MRI_ANALYSES : "owns"
    AUTH_USERS ||--o{ MRI_ANALYSES : "uploads"
```

### Constraints and access notes

- Organization slugs are globally unique; team and project identifiers are unique per organization. Membership rows are unique per organization/user and team/user; task-label rows have a composite primary key.
- Organization roles are constrained by `app_role`; project, task, sprint, and invitation states use migration enums. MRI status and format use check constraints. Invitation roles exclude `super_admin`; task points cannot be negative, tasks cannot be their own parent, and sprint end dates cannot precede start dates.
- Organization names, identifiers, task titles, comment text, labels, and invitation combinations have migration-defined length, format, or uniqueness constraints; the invitation token has a unique index.
- MRI uploads are limited to 100 MiB and supported formats. `storage_path` is unique. The private bucket has Storage policies; row access is enforced by PostgreSQL RLS and organization membership.
- `AUTH_USERS` is shown only by its referenced `id`; the Supabase-managed table is not defined by this repository's migrations. Nullable foreign keys are optional relationships.
