# 09 — Data Flow Diagram

This diagram follows MRI data through the browser, authenticated Next.js routes, Supabase, and the private inference service. PostgreSQL metadata and Storage file objects are separate stores.

```mermaid
flowchart LR
    Researcher["Researcher<br/>MRI file and actions"]

    subgraph Client["Client boundary"]
        Browser["Next.js browser UI<br/>early file checks; display"]
    end

    subgraph App["Application boundary"]
        Routes["Next.js API routes<br/>session, membership, validation"]
        MlClient["ML service client"]
    end

    subgraph Supabase["Supabase boundary"]
        Auth["Auth session"]
        DB[("PostgreSQL<br/>mri_analyses metadata and results")]
        Bucket[("Private mri-scans bucket<br/>original scan objects")]
    end

    subgraph Inference["Private inference boundary"]
        Service["FastAPI<br/>decode, preprocess, infer"]
        Models[("Read-only model checkpoints")]
    end

    Researcher -->|"MRI file and request"| Browser
    Browser -->|"multipart upload / run request"| Routes
    Routes <-->|"resolve session"| Auth
    Routes <-->|"membership and RLS-protected record"| DB
    Routes -->|"store source bytes"| Bucket
    Bucket -->|"source bytes for analysis"| Routes
    Routes -->|"authorized scan bytes"| MlClient
    MlClient -->|"private HTTP /v1/analyze"| Service
    Models -->|"loaded weights and metadata"| Service
    Service -->|"classification / segmentation result JSON"| MlClient
    MlClient --> Routes
    Routes -->|"persist status, result, model version"| DB
    DB -->|"authorized metadata and result"| Routes
    Bucket -->|"authorized preview or original file"| Routes
    Routes -->|"result, preview, or download response"| Browser
    Browser -->|"display result or save original scan"| Researcher
```

The browser does not call the ML API or access private Storage directly. Analysis results are persisted as JSON metadata; the original scan remains a private Storage object. No report document is generated.
