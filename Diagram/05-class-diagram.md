# 05 — Class Diagram

The diagram distinguishes database rows, application modules, and Python model/service classes. It follows the MRI route and inference implementation; it does not imply a background job queue.

```mermaid
classDiagram
    direction LR

    class AnalysisApiRoutes {
        <<Next.js module>>
        +createAnalysis()
        +getAnalysis()
        +deleteAnalysis()
        +runAnalysis()
        +getPreview()
        +downloadOriginal()
    }

    class AnalysisActions {
        <<server actions module>>
        +getOrgAnalyses(orgId)
        +getOrgAnalysisCount(orgId)
        +getMriAnalysis(analysisId)
    }

    class MriAnalysisRecord {
        <<PostgreSQL row>>
        +uuid id
        +uuid org_id
        +uuid user_id
        +string file_name
        +string file_format
        +string storage_path
        +integer file_size
        +string status
        +jsonb result
        +jsonb metadata
        +string error_message
        +string model_version
        +timestamp created_at
        +timestamp completed_at
        +timestamp updated_at
    }

    class SupabaseServerClientFactory {
        <<module>>
        +createClient()
    }

    class MlServiceHelpers {
        <<module>>
        +getMlServiceEndpoint(path)
        +getMlServiceOverview()
    }

    class FastApiApplication {
        <<Python module>>
        +readiness()
        +model_metadata()
        +evaluation_reports()
        +analyze()
        +preview()
    }

    class ImageIO {
        <<Python module>>
        +read_upload()
        +decode_image()
        +normalize()
        +classifier_input()
        +segmentation_input()
        +encode_preview()
    }

    class ModelRegistry {
        +status(name)
        +ready_models()
        +get(name)
        +checkpoint_hash(name)
    }

    class ImageClassifier {
        +forward(input)
    }

    class MonaiUNet {
        <<MONAI model>>
        +forward(input)
    }

    class TrainingAndEvaluationScripts {
        <<CLI modules>>
        +train_classifier()
        +train_segmentation()
        +evaluate_checkpoint()
    }

    class StorageObject {
        <<private mri-scans bucket object>>
        +path
    }

    AnalysisApiRoutes ..> SupabaseServerClientFactory : auth, metadata, scan files
    AnalysisActions ..> SupabaseServerClientFactory : history and detail queries
    AnalysisApiRoutes ..> MlServiceHelpers : resolve private service endpoints
    AnalysisApiRoutes ..> FastApiApplication : private analyze and preview requests
    MlServiceHelpers ..> FastApiApplication : readiness and evaluation requests
    FastApiApplication ..> ImageIO : decode and preprocess
    FastApiApplication ..> ModelRegistry : readiness and inference
    ModelRegistry ..> ImageClassifier : optional classifier checkpoint
    ModelRegistry ..> MonaiUNet : optional segmentation checkpoint
    TrainingAndEvaluationScripts ..> ImageIO : shared preprocessing
    TrainingAndEvaluationScripts ..> ImageClassifier : classifier training
    TrainingAndEvaluationScripts ..> MonaiUNet : segmentation training
    SupabaseServerClientFactory ..> MriAnalysisRecord : RLS-protected SQL
    MriAnalysisRecord ..> StorageObject : storage_path reference, not a SQL foreign key
```

`ModelRegistry` lazily loads each model on its first readiness or inference request and caches its status and model for the process lifetime. The `storage_path` value identifies an object in Supabase Storage; the SQL schema intentionally does not declare a foreign key to that object.
