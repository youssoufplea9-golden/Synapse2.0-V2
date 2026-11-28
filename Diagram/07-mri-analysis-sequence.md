# 07 — MRI Analysis Sequence

The sequence covers the two synchronous application requests: upload and analysis. Authentication and membership/RLS checks precede access to files and records. Classification and segmentation are conditional on loaded models.

```mermaid
sequenceDiagram
    autonumber
    actor Researcher
    participant Browser as Next.js browser UI
    participant App as Next.js API
    participant Auth as Supabase Auth
    participant DB as PostgreSQL with RLS
    participant Store as Private Supabase Storage
    participant ML as FastAPI ML service
    participant Registry as ModelRegistry

    Researcher->>Browser: Select MRI and organization
    Browser->>Browser: Check supported extension and file size
    Browser->>App: POST /api/analyses (multipart)
    App->>App: Check request content-length limit
    App->>Auth: Resolve session with getUser()
    Auth-->>App: Authenticated user or error
    App->>App: Parse form and validate file type and size
    App->>DB: Verify organization membership
    DB-->>App: Membership result
    App->>Store: Upload original scan to private mri-scans bucket
    Store-->>App: storage_path
    App->>DB: Insert mri_analyses metadata row
    DB-->>App: Analysis id and initial status
    App-->>Browser: Created analysis
    Browser-->>Researcher: Show analysis record

    Researcher->>Browser: Run analysis
    Browser->>App: POST /api/analyses/{id}/run
    App->>Auth: Resolve session
    Auth-->>App: Authenticated user
    App->>DB: Read authorized row and claim processing status
    DB-->>App: Analysis metadata and storage_path
    App->>Store: Download original scan
    Store-->>App: MRI bytes
    App->>ML: POST /v1/analyze with MRI bytes
    ML->>Registry: Get classifier and segmenter (lazy load if needed)

    alt No compatible model is ready
        Registry-->>ML: No ready inference model
        ML-->>App: Service unavailable
        App->>DB: Persist model_unavailable status and error
        App-->>Browser: Analysis unavailable
        Browser-->>Researcher: Show actionable error
    else At least one compatible model is ready
        Registry-->>ML: Ready model(s)
        ML->>ML: Validate upload, decode image, normalize intensities
        opt Classifier checkpoint is ready
            ML->>ML: Prepare classifier input, infer, format classification
        end
        opt Segmentation checkpoint is ready
            ML->>ML: Prepare segmentation input, infer, postprocess mask and counts
        end
        ML-->>App: Available predictions and model metadata
        App->>DB: Persist result, status, model version, completion time
        DB-->>App: Updated analysis
        App-->>Browser: Analysis result
        Browser-->>Researcher: Display available classification and/or segmentation
    end
```

Preview and original-file download use separate authenticated routes. They read the authorized analysis row and scan object; they do not create an analysis report file.
