<div align="center">
  <img src="docs/assets/synapse-brain-loop.gif" alt="A detailed 3D human brain rotating through a full 360-degree turn under cool blue and cyan lighting" width="100%">
  <br>
  <h1>SYNAPSE 2.0</h1>
  <p><strong>Brain MRI Research Workspace</strong></p>
  <p>Thoughtful imaging workflows for academic neuroscience research, with a continuously rotating 3D anatomical brain.</p>
  <p><a href="docs/assets/synapse-brain-static.png">View the high-resolution static fallback</a></p>
  <p><sub>3D mesh: <a href="https://3d.nih.gov/entries/20960?version=1">Human Reference Atlas, Brain Male v1.3</a> (CC BY 4.0), based on the Allen Human Reference Atlas &ndash; 3D, 2020.</sub></p>
  <p><sub>NEUROSCIENCE &nbsp;·&nbsp; MEDICAL IMAGING &nbsp;·&nbsp; MACHINE LEARNING</sub></p>
</div>

---

> **Research use only.** Synapse is an academic research prototype, not a medical device or diagnostic service. Never use model output to make clinical decisions. Upload only de-identified data your institution is authorized to process.

Synapse brings organization-scoped brain MRI records and optional model-assisted review into the existing Next.js and Supabase application. Model outputs require compatible checkpoints; evaluation metrics require genuine reports that match the loaded checkpoint.

## Research workspace

| Workflow | What it provides |
| --- | --- |
| **Private scan records** | Organization-scoped MRI upload and history, backed by authenticated access and private Supabase Storage. |
| **Scan review** | Scan details, source download, 2D and volume-slice previews, optional segmentation overlays, and owner/administrator deletion. |
| **Model readiness** | Visibility into configured model availability; no placeholder predictions when trained artifacts are absent. |
| **Evaluation transparency** | Performance information only from real evaluation reports associated with the loaded checkpoint. |

Supported uploads include JPEG, PNG, DICOM, and NIfTI (`.nii` and `.nii.gz`) files up to 100 MiB, with server-side validation.

**No trained weights, acquired datasets, inference results, or evaluation metrics are included by default.** The application does not invent predictions or benchmark values.

## Technology

| Layer | Technologies |
| --- | --- |
| Web application | Next.js 15 App Router, React 19, TypeScript, Tailwind CSS |
| Identity and data | Supabase Auth, PostgreSQL, Row Level Security, private Storage |
| MRI processing | Separate Python/FastAPI service |
| Infrastructure | Redis, Docker Compose, Nginx |
| Quality | Vitest, Playwright |

## Run locally

### Web application

Prerequisites: Node.js 20 or later, npm, the Supabase CLI, and Docker for local Supabase services.

1. Install dependencies and create the environment file:

   ```powershell
   npm ci
   Copy-Item .env.example .env
   ```

2. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and the required Supabase service credentials in `.env`. For local development, use the connection details printed by `supabase start`.

3. Start Supabase and apply the migrations:

   ```powershell
   supabase start
   npm run db:reset
   ```

4. Start the web application:

   ```powershell
   npm run dev
   ```

The web application is available at `http://localhost:3000`.

### Optional MRI service

Use Python 3.11 in an isolated environment. From the repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r .\ml-service\requirements-dev.txt
$env:SYNAPSE_MODELS_PATH = "C:\path\to\trained-models"
uvicorn app:app --app-dir .\ml-service --host 127.0.0.1 --port 8000
```

Set `ML_SERVICE_URL=http://localhost:8000` in `.env`. Without compatible model artifacts, inference remains unavailable and no predictions are fabricated. See the [ML service guide](ml-service/README.md) for routes, data manifests, training, and evaluation.

### Docker Compose

Configure `.env`, then run:

```powershell
docker compose up --build
```

The ML API has no published host port and is available only to the application over the private Compose network. Mount checkpoints using `SYNAPSE_MODELS_PATH`; restart `ml-api` after changing model artifacts.

## Data and model artifacts

Datasets and checkpoints are intentionally excluded from source control. Researchers are responsible for obtaining authorized datasets, reviewing release licenses and access conditions, recording provenance, and following applicable ethics and data-governance approvals. Synapse does not automatically download gated data.

To enable inference or publish performance metrics, provide a compatible trained checkpoint and a genuine evaluation report from a documented held-out dataset. Record the model version, preprocessing, dataset release, split, and evaluation protocol. Dataset and split descriptions are researcher-provided and are not independently verified by the application. No clinical validation is implied.

## Development checks

```powershell
npm run type-check
npm test
npm run lint
npm run build
```

End-to-end tests use Playwright:

```powershell
npm run test:e2e
```

## Further reading

- [Architecture overview](docs/SYNAPSE_2_ARCHITECTURE.md)
- [Existing application audit](docs/SYNAPSE_2_AUDIT.md)
- [ML service and researcher workflow](ml-service/README.md)

---

<div align="center">
  <sub>AN ACADEMIC RESEARCH PROTOTYPE &nbsp;·&nbsp; NOT FOR CLINICAL USE</sub>
</div>
