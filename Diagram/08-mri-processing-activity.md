# 08 — MRI Processing Activity

The activity diagram shows the implemented upload and inference checks. The classifier and segmenter are independent optional branches; failure paths return explicit errors rather than placeholder predictions.

```mermaid
flowchart TD
    Start([Start])
    Select["Researcher selects MRI file"]
    ClientCheck{"Client extension and size valid?"}
    Submit["Submit multipart upload"]
    Auth{"Authenticated and organization member?"}
    ServerCheck{"Non-empty, supported format,<br/>within 100 MiB limit?"}
    Store["Store original object in private bucket"]
    Metadata["Create MRI analysis metadata row"]
    Run["Request analysis"]
    Claim{"Authorized record can enter processing?"}
    Download["Read original scan from Storage"]
    Ready{"At least one model checkpoint ready?"}
    ReadUpload["Validate ML upload suffix and size;<br/>read bytes"]
    Format{"Select decoder from file format"}
    Dicom["Read DICOM pixel data with pydicom"]
    Nifti["Read NIfTI volume with nibabel"]
    Raster["Decode PNG/JPEG with OpenCV"]
    Decode{"Validate decoded shape, voxel count,<br/>and finite values"}
    Normalize["Convert to supported array;<br/>normalize finite intensities"]
    Classifier{"Classifier checkpoint ready?"}
    Classify["Prepare center slice / resize / normalize;<br/>run classification"]
    Segmenter{"Segmentation checkpoint ready?"}
    Segment["Prepare model input;<br/>run segmentation and postprocess mask"]
    Results["Build result JSON and model metadata"]
    Persist["Persist results and completed status"]
    Display["Display available results"]
    Invalid["Return validation or authorization error"]
    DecodeError["Mark failed and return decode error"]
    NoModel["Mark unavailable and return service error"]
    InferenceError["Mark failed and return inference error"]
    End([End])

    Start --> Select --> ClientCheck
    ClientCheck -- No --> Invalid --> End
    ClientCheck -- Yes --> Submit --> Auth
    Auth -- No --> Invalid
    Auth -- Yes --> ServerCheck
    ServerCheck -- No --> Invalid
    ServerCheck -- Yes --> Store --> Metadata --> Run --> Claim
    Claim -- No --> Invalid
    Claim -- Yes --> Download --> Ready
    Ready -- No --> NoModel --> End
    Ready -- Yes --> ReadUpload --> Format
    ReadUpload -- Invalid or oversized --> Invalid
    Format --> Dicom
    Format --> Nifti
    Format --> Raster
    Dicom --> Decode
    Nifti --> Decode
    Raster --> Decode
    Decode -- Invalid or non-finite --> DecodeError --> End
    Decode -- Valid --> Normalize
    Normalize --> Classifier
    Classifier -- Yes --> Classify --> Results
    Classifier -- No --> Segmenter
    Classify --> Segmenter
    Segmenter -- Yes --> Segment --> Results
    Segmenter -- No --> Results
    Results --> Persist --> Display --> End
    Classify -. inference exception .-> InferenceError
    Segment -. inference exception .-> InferenceError
    InferenceError --> End
```

The browser performs an initial extension/size check; the server repeats authoritative validation. The ML service performs decoding and preprocessing. Segmentation postprocessing maps the predicted mask to the decoded image dimensions. A successful response may contain classification, segmentation, or both, depending on loaded models.
