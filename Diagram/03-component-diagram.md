# 03 — Component Diagram

This component view separates the Next.js UI and server boundary from Supabase and the private Python service. Boxes labeled as modules are source modules, not invented runtime classes.

```mermaid
flowchart LR
    User["Researcher"]

    subgraph Frontend["Next.js frontend"]
        Pages["App Router pages<br/>analysis, history, models"]
        Upload["MriUpload component"]
        Detail["AnalysisDetail component<br/>preview and result display"]
        User --> Pages
        Pages --> Upload
        Pages --> Detail
    end

    subgraph Server["Next.js server"]
        Middleware["src/middleware.ts<br/>session and route checks"]
        Routes["MRI route handlers<br/>upload, detail, delete, run, file, preview"]
        Actions["src/actions/analyses.ts<br/>history and record queries"]
        Validation["mri-upload validation<br/>format and 100 MiB limit"]
        SupabaseClient["Supabase SSR server client"]
        MLClient["src/lib/ml-service.ts<br/>URL and readiness/report parsing"]
        Summary["/api/ai/summary<br/>legacy project/sprint summary"]
    end

    subgraph Supabase["Supabase services"]
        Auth["Auth"]
        Postgres[("PostgreSQL + RLS")]
        Bucket[("Private mri-scans bucket")]
    end

    subgraph Python["ml-service"]
        FastAPI["app.py<br/>FastAPI endpoints"]
        ImageIO["image_io.py<br/>read, decode, normalize, preview"]
        Registry["model_registry.py<br/>lazy-load and validate artifacts"]
        Models["models.py<br/>ImageClassifier and MONAI U-Net builder"]
        TrainEval["training.py, train_*.py, evaluate.py<br/>CLI workflows"]
    end

    RedisUtil["src/lib/redis.ts<br/>Redis utilities"]
    RedisServer[("Compose Redis")]
    Checkpoints[("Mounted checkpoint and metadata files")]
    AIProviders["Optional OpenAI / Gemini APIs"]

    Upload -->|"POST /api/analyses"| Routes
    Detail -->|"run, preview, file, delete"| Routes
    Pages --> Middleware
    Routes --> Validation
    Routes --> SupabaseClient
    Actions --> SupabaseClient
    Middleware --> SupabaseClient
    Routes --> MLClient
    SupabaseClient --> Auth
    SupabaseClient --> Postgres
    SupabaseClient --> Bucket
    MLClient -->|"HTTP /v1/*"| FastAPI
    FastAPI --> ImageIO
    FastAPI --> Registry
    Registry --> Models
    Registry --> Checkpoints
    TrainEval --> ImageIO
    TrainEval --> Models
    Summary --> Postgres
    Summary --> AIProviders
    RedisUtil -.-> RedisServer
```

The Redis utility and Compose Redis service exist, but the current application has no production call sites for the utility. Training and evaluation are command-line scripts, not application API components.
