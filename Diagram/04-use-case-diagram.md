# 04 — Use Case Diagram

This flowchart uses actors and use-case nodes because Mermaid has no native UML use-case syntax. Solid connections are implemented; dashed connections explicitly mark functionality absent from the application UI.

```mermaid
flowchart LR
    Researcher["Researcher<br/>authenticated organization member"]
    OrgAdmin["Organization administrator"]
    SuperAdmin["Platform super administrator"]

    Upload(["Upload MRI"])
    ViewScan(["View scan and metadata"])
    History(["Browse analysis history"])
    Run(["Run analysis<br/>when a model is ready"])
    Classification(["View classification output<br/>when classifier is ready"])
    Segmentation(["View segmentation counts / overlay<br/>when segmenter is ready"])
    Download(["Download original scan"])
    Readiness(["View model readiness<br/>and verified evaluation metrics"])
    Members(["Manage organization members"])

    Report(["Download analysis report<br/>not implemented"])
    Datasets(["Manage datasets in the UI<br/>not implemented"])
    ModelCrud(["Manage or train models in the UI<br/>not implemented"])

    Researcher --> Upload
    Researcher --> ViewScan
    Researcher --> History
    Researcher --> Run
    Researcher --> Classification
    Researcher --> Segmentation
    Researcher --> Download
    Researcher --> Readiness

    OrgAdmin --> Upload
    OrgAdmin --> ViewScan
    OrgAdmin --> History
    OrgAdmin --> Run
    OrgAdmin --> Download
    OrgAdmin --> Members
    SuperAdmin --> Members

    Researcher -.->|"not available"| Report
    OrgAdmin -.->|"not available"| Datasets
    OrgAdmin -.->|"not available"| ModelCrud

    classDef implemented fill:#e7f5ec,stroke:#27824b,color:#163d24
    classDef unavailable fill:#fff1f0,stroke:#c44536,color:#5b201b,stroke-dasharray:5 5
    class Upload,ViewScan,History,Run,Classification,Segmentation,Download,Readiness,Members implemented
    class Report,Datasets,ModelCrud unavailable
```

All organization members may upload and view analyses through membership checks and RLS. Deletion is restricted to the uploader or an organization administrator. The UI downloads source scans, not generated reports. Model training and evaluation scripts exist outside the UI; dataset acquisition and management are researcher-managed.
