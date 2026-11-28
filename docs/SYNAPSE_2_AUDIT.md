# Synapse 2.0 Existing Application Audit

## Summary

Synapse is an existing Next.js 15 App Router application with Supabase authentication and organization-scoped access, a PostgreSQL schema managed by Supabase migrations, Redis, and Docker/Nginx deployment. The repository has reusable authentication, RBAC, profile, organization, and deployment foundations. Its current product surface is a generic project-management SaaS; MRI workflows and an ML service are not present.

## Reusable

- Next.js 15, React 19, TypeScript, Tailwind, Framer Motion, Zustand, React Query, and Zod are already configured.
- Supabase Auth, server/client helpers, protected routes, MFA, profiles, and organization membership support preserving existing account security.
- Supabase migrations, generated database types, and RLS are the natural place to add organization-scoped analysis metadata.
- Docker Compose already provides the Next.js app, Redis, Nginx, TLS certificate volumes, health checks, and a private bridge network.
- Vitest and Playwright are configured for focused regression and workflow tests.

## Gaps and Adaptation

- The landing page, dashboard, organization sidebar, and project routes present project-management concepts and need a medical-research identity.
- There are no MRI upload, image preview, analysis history, model evaluation, dataset, or model-service flows.
- No Python/FastAPI service, preprocessing pipeline, model artifacts, training scripts, or evaluation results are present.
- Supabase RLS already scopes organizations and their records through JWT role claims and the `authorize`/`is_org_member` functions.
- The database type map lacked relation/view metadata required by the installed Supabase client types. Legacy profile embeds also referenced relationships that do not exist in the SQL schema; type metadata and queries must match actual foreign keys.
- Supabase Storage has a 50 MiB local default limit, which is below the proposed MRI upload limit and must be aligned with the application and deployment configuration.
- Model results and performance must remain explicitly unavailable until real trained weights and evaluation outputs exist; do not use demo predictions or invented metrics.
- The new analysis records and uploaded scan objects need explicit ownership/organization authorization, validation, size limits, retention behavior, and secure storage configuration.
- Docker can retain the current services and add the ML API and required persistent model/data volumes without introducing a second application database.
- Docker binaries are present in this development environment, but the Docker daemon is unavailable, so image builds and service startup cannot be verified here.

## Transformation Approach

Keep Supabase as the identity and application-data authority, preserve existing account/security features, and add MRI-specific pages and organization-scoped records. Introduce the Python service as a separately deployable API whose health and model-readiness states are distinct. Document hardware, dataset-access, training, and clinical-validation limitations rather than implying unavailable capabilities.
