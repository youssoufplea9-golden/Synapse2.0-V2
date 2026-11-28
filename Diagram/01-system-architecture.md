# 01 — System Architecture

This diagram shows the implemented request path and external services. Supabase owns authentication, relational metadata, and private scan objects; the Next.js server mediates MRI uploads and inference.

```mermaid
flowchart LR
    Researcher["Researcher"]
    Browser["Browser<br/>Next.js pages and components"]

    subgraph Edge["Production edge (Docker Compose)"]
        Nginx["Nginx<br/>TLS and reverse proxy"]
    end

    subgraph Web["Next.js application"]
        UI["App Router UI<br/>MRI upload, history, results"]
        API["Route handlers<br/>auth, validation, analysis orchestration"]
        Actions["Server actions<br/>organization and analysis queries"]
    end

    subgraph Supabase["Supabase platform (external to Compose)"]
        Auth["Supabase Auth<br/>sessions, OAuth, MFA"]
        DB[("PostgreSQL<br/>RLS-protected metadata")]
        Storage[("Private Storage bucket<br/>mri-scans")]
    end

    subgraph ML["Private FastAPI service"]
        APIv1["/v1/analyze and /v1/preview"]
        Registry["ModelRegistry<br/>lazy validation; cached after first access"]
        Classifier["Optional ImageClassifier<br/>classifier.pt + classifier.json"]
        Segmenter["Optional MONAI U-Net<br/>segmentation.pt + segmentation.json"]
        Reports["Optional verified evaluation JSON"]
    end

    Checkpoints[("Read-only /models mount<br/>not bundled by default")]
    Redis[("Redis 7<br/>Compose service; no current production callers")]
    OAuth["Configured OAuth providers<br/>Google, GitHub, Azure, LinkedIn"]
    AI["Optional OpenAI / Gemini APIs<br/>legacy project and sprint summaries only"]

    Researcher --> Browser
    Browser -->|"HTTPS in production"| Nginx
    Nginx --> UI
    Browser -->|"direct in local development"| UI
    UI --> API
    UI --> Actions
    API -->|"getUser / session"| Auth
    Actions -->|"Supabase SSR client"| Auth
    API -->|"queries; RLS applies"| DB
    Actions -->|"queries; RLS applies"| DB
    API -->|"upload, download, signed URL"| Storage
    API -->|"private HTTP; multipart scan"| APIv1
    APIv1 --> Registry
    Registry --> Classifier
    Registry --> Segmenter
    Registry --> Checkpoints
    Checkpoints --> Reports
    APIv1 --> Reports
    API -->|"optional task-summary route"| AI
    Auth <-->|"OAuth redirect"| OAuth
    Web -.->|"utility configured; no production call sites"| Redis
```

**Availability boundary:** Classification and segmentation execute only when their respective compatible checkpoints are loaded. The service returns unavailable status instead of fabricated predictions. MRI files are not sent to the optional project/sprint summary providers.
