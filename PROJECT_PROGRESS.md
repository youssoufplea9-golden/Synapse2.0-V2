# Synapse 2.0 Progress

## Stages 1-3 — Audit, research UI, and application data layer

Status: Complete.

- Audited the existing Next.js, Supabase, Redis, Docker Compose, and Nginx foundations.
- Reframed the application as an academic brain-MRI research workspace, retaining its existing authentication and organization model.
- Added organization-scoped MRI records, private storage policies, authenticated upload/history/detail APIs, signed source access, and owner/administrator deletion.
- Aligned web, storage, and proxy upload limits to 100 MiB and added server-side validation.

## Stages 4-5 — MRI service and researcher-provided data workflow

Status: Implemented; Python runtime tests remain unverified in this environment.

- Added the FastAPI service, checkpoint registry, image decoding/preprocessing, inference, volume previews, optional segmentation overlays, training scripts, and held-out evaluation tooling.
- Added model and evaluation readiness routes. Evaluation reports are checked against the loaded checkpoint SHA-256; missing, malformed, or stale reports are not presented as verified metrics.
- Added service upload and voxel limits, metadata validation, CPU-first dependency/container configuration, and focused image/model-registry tests.
- No datasets, trained weights, inference results, or performance claims are included by default.

## Stages 6-8 — Web integration, container configuration, and documentation

Status: Complete.

- Added authenticated web API routes for running analyses and proxying MRI slice previews; results are persisted only after response validation.
- Added live model readiness and verified evaluation display, analysis status/error reporting, and scan-detail controls for analysis, volume navigation, and overlays.
- Added a private Compose `ml-api` service and documented model artifact mounting, restart behavior, evaluation commands, limits, and trust boundaries.

## Stage 9 — Validation

- `npm run type-check`: passed.
- `npm test`: passed, 103 tests.
- `npm run lint`: passed with existing warnings.
- `npm run build`: passed.
- `docker compose config --quiet`: passed using a temporary `.env` copied from `.env.example`; the temporary file was removed. Docker image build/runtime were not validated.
- Pylance syntax checks: passed for the service entry point, image I/O, model registry, and evaluation script.
- Python tests could not be collected: only Python 3.13 is installed, while the documented ML environment targets Python 3.11, and the selected interpreter lacks MONAI. Pylance syntax checks passed for the service, training, evaluation, and image-I/O files.

No clinical validation is implied. Synapse is an academic research prototype and must not be used to guide clinical decisions.
