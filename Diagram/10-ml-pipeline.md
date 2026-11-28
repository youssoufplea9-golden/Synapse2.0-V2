# 10 — Machine-Learning Pipeline

This pipeline distinguishes implemented scripts and service behavior from researcher-provided data work. Training is not an application UI feature, and inference is unavailable until compatible artifacts are mounted.

```mermaid
flowchart LR
    Acquisition["Dataset acquisition and license review<br/>researcher-managed"]
    Annotations["Annotations / masks and provenance<br/>researcher-provided"]
    Manifest["Task-specific manifest and file checks<br/>implemented by CLI scripts"]
    Quality["Data quality review, deduplication,<br/>and train/validation/test splitting<br/>not performed by scripts"]

    subgraph Training["Implemented offline CLI training"]
        ClassifierData["Classifier preprocessing"]
        ClassifierTrain["train_classifier.py"]
        SegmentationData["Segmentation preprocessing"]
        SegmentationTrain["train_segmentation.py"]
        Export[("Checkpoint + matching metadata")]
    end

    subgraph Evaluation["Implemented separate evaluation CLI"]
        Heldout["Researcher supplies held-out labeled manifest"]
        Evaluate["evaluate.py"]
        Metrics[("Metrics JSON with checkpoint SHA-256")]
    end

    subgraph Runtime["Implemented inference service"]
        Mount["Deployment-provided read-only /models mount"]
        Registry["ModelRegistry lazy validation;<br/>status and model cached per process"]
        Ready{"Compatible task artifacts ready?"}
        Inference["FastAPI /v1/analyze"]
        Result["Classification and/or segmentation response"]
    end

    Acquisition -.->|"external input"| Manifest
    Annotations -.->|"external input"| Manifest
    Manifest --> ClassifierData
    Manifest --> SegmentationData
    Quality -.->|"not automated; complete externally"| Manifest
    ClassifierData --> ClassifierTrain --> Export
    SegmentationData --> SegmentationTrain --> Export
    Export --> Heldout
    Heldout --> Evaluate --> Metrics
    Export --> Mount
    Metrics --> Mount
    Mount --> Registry --> Ready
    Ready -- Yes --> Inference --> Result
    Ready -- No --> Unavailable["Model readiness reports unavailable;<br/>no prediction is fabricated"]
```

Training and evaluation consume researcher-provided manifests; the scripts do not acquire datasets or establish an independent validation/split protocol. Evaluation reports are usable only when their task, checkpoint digest, and required metadata match the loaded model. Model checkpoints and evaluation reports are not bundled by default.
