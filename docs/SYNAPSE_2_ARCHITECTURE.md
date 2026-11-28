# Synapse 2.0 Architecture

## Runtime components

```mermaid
flowchart LR
    Browser["Researcher browser"]
    Proxy["Nginx reverse proxy"]
    Web["Next.js application and API"]
    Auth["Supabase Auth"]
    DB[("Supabase PostgreSQL\nRLS-protected metadata")]
    Store[("Private Supabase Storage\nMRI source files")]
    ML["Private FastAPI MRI service"]
    Weights[("Optional model checkpoints\nread-only mount")]
    Eval[("Optional evaluation report\nread-only mount")]

    Browser -->|HTTPS| Proxy
    Proxy --> Web
    Web -->|session validation| Auth
    Web -->|organization-scoped queries| DB
    Web -->|authorized upload/download| Store
    Web -->|internal HTTP; no browser access| ML
    ML --> Weights
    ML --> Eval
```

Supabase remains the identity, authorization, metadata, and source-file authority. The model service is isolated from public browser traffic and is not required for authentication, upload history, or source-file access. Redis remains available for the existing application infrastructure.

## Upload and analysis flow

1. A signed-in workspace member selects a supported file. The web client validates the extension and the 100 MiB limit for early feedback; the API repeats validation and checks organization membership.
2. The API stores the source in the private `mri-scans` bucket under an organization- and user-scoped path, then inserts the corresponding `mri_analyses` row. If the row insert fails, it attempts to remove the uploaded object and reports cleanup failures.
3. RLS scopes analysis metadata to workspace members. The storage object policy applies the same workspace boundary; deletion is limited to the uploader or an administrator.
4. An authenticated Next.js API route claims the analysis record before downloading its source and calling `POST /v1/analyze`. It persists only a validated service response and checkpoint identifiers. Model unavailability and processing failures are written to the record; concurrent processing is rejected. If deletion or another change wins the race, the conditional result update does not recreate or overwrite the changed record.
5. Authenticated file access is mediated by the Next.js API, which issues a short-lived signed storage URL only after checking the user's session and analysis visibility.
6. Volume previews are proxied through an authenticated Next.js route to `POST /v1/preview`; optional overlays are computed by an available segmentation checkpoint. PNG responses are bounded and marked non-cacheable.

## Model service and evaluation

- The FastAPI service is internal-only in Compose (`expose`, no published host port) and has no end-user authentication. Keep it on a private application network.
- Uploads to the service are capped at 100 MiB and 2 million decoded pixels/voxels. Supported formats are JPEG, PNG, DICOM, NIfTI, and compressed NIfTI. NIfTI navigation uses the stored third axis; the service does not claim orientation normalization or resampling.
- The model registry loads checkpoints once at startup. Adding or replacing artifacts requires restarting the service. Missing artifacts do not prevent the liveness check or Compose startup, but model-specific inference returns unavailable.
- `/v1/models` reports readiness. `/v1/evaluation` serves only reports whose task, metrics, held-out split metadata, and checkpoint SHA-256 match the loaded model; missing reports are unavailable and malformed/stale reports are rejected.
- Evaluation scripts compute metrics from researcher-provided labeled manifests. Dataset names, versions, and held-out split declarations are inputs, not independently verified provenance or validation.
- The default Python image uses CPU-only PyTorch. GPU deployment requires a separately compatible CUDA-enabled dependency build and device configuration.

## Data and trust boundaries

- MRI source files and model artifacts are not committed to the repository. Dataset downloads requiring registration, approval, or license acceptance remain an explicit researcher action.
- The model and dataset paths are deployment-provided volumes. The inference service should mount model artifacts read-only; training and evaluation are separate, explicit workflows.
- Do not upload identifiable patient information. This academic research prototype is not a medical device, diagnostic tool, or substitute for clinical judgment.
- A healthy API process does not imply a model is ready. Readiness and evaluation status must be tied to the presence and validation of real artifacts and reports.
