# Synapse 2.0 Architecture Diagrams

This directory is the source of truth for Synapse architecture diagrams. The diagrams were checked against the current Next.js routes and components, Supabase migrations, FastAPI service, and Docker Compose configuration.

## Repository organization

The existing repository already follows the framework's conventional boundaries, so no application files were moved:

| Path | Responsibility |
| --- | --- |
| `src/app`, `src/components`, `src/actions`, `src/lib` | Next.js pages, UI, server actions, API handlers, and shared services |
| `ml-service` | FastAPI inference API, image preprocessing, model definitions, training, evaluation, and Python tests |
| `supabase` | Supabase local configuration, SQL migrations, and seed data |
| `nginx` | Reverse-proxy configuration and TLS parameters |
| `scripts` | VPS and SSL setup scripts |
| `e2e` | Playwright end-to-end tests |
| `docs` | Existing architecture, audit, database, and service documentation |
| `Diagram` | Mermaid architecture and workflow diagrams |

Keeping these paths avoids breaking Next.js, Docker build contexts, Supabase migrations, and existing relative links.

## Diagram index

| # | Diagram | Contents |
| --- | --- | --- |
| 01 | [System architecture](01-system-architecture.md) | Browser, Next.js, Supabase, storage, ML, optional integrations, and trust boundaries |
| 02 | [Deployment architecture](02-deployment-architecture.md) | Docker Compose services, external Supabase, ports, network, and volumes |
| 03 | [Component diagram](03-component-diagram.md) | Next.js and Python components and their dependencies |
| 04 | [Use case diagram](04-use-case-diagram.md) | Implemented researcher/admin actions and unavailable features |
| 05 | [Class diagram](05-class-diagram.md) | MRI record, API modules, preprocessing, model registry, and model classes |
| 06 | [Database ERD](06-database-erd.md) | Tables and relationships from the Supabase migrations |
| 07 | [MRI analysis sequence](07-mri-analysis-sequence.md) | Upload, authorization, storage, inference, persistence, and display |
| 08 | [MRI processing activity](08-mri-processing-activity.md) | Validation, decoding, preprocessing, inference, and error paths |
| 09 | [Data flow diagram](09-data-flow-diagram.md) | MRI bytes, metadata, model results, and access boundaries |
| 10 | [Machine-learning pipeline](10-ml-pipeline.md) | Researcher-provided data, training, evaluation, model loading, and inference |
| 11 | [Docker infrastructure](11-docker-infrastructure.md) | Actual Compose images, services, networks, ports, dependencies, and volumes |

## Implementation notes

- Supabase Auth, PostgreSQL, and Storage are configured through the Supabase project/CLI; they are not services in `docker-compose.yml`.
- The FastAPI service is private to the Compose network. Inference depends on compatible model checkpoints and metadata supplied through the read-only `/models` mount; none are bundled by default.
- Dataset acquisition, annotations, provenance, and training/evaluation splits are researcher responsibilities. The training scripts do not download data, create splits, or perform a validation phase.
- The Compose file provisions Redis and the application contains Redis utilities, but there are no production call sites for those utilities in the current `src` tree.
- MRI reports are not exportable from the UI. The UI can download the original scan and display verified evaluation metrics when matching evaluation files exist.
- The app's optional OpenAI/Gemini integration summarizes legacy project or sprint tasks; it is not part of MRI inference.
