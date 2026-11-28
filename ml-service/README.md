# Synapse ML service

This CPU-capable FastAPI service provides inference and slice previews for a small 2D image classifier and MONAI U-Net segmentation models. It includes training and evaluation scripts, but no dataset or trained weights. It never creates placeholder outputs: prediction routes return HTTP 503 until a compatible checkpoint and metadata pair are installed.

## Install and run

Use Python 3.11 in an isolated environment. Run these commands from the repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r .\ml-service\requirements-dev.txt
$env:SYNAPSE_MODELS_PATH = "C:\path\to\trained-models"
uvicorn app:app --app-dir .\ml-service --host 127.0.0.1 --port 8000
```

From inside `ml-service`, install with `python -m pip install -r requirements-dev.txt` and run `uvicorn app:app`. The model directory is selected from `SYNAPSE_MODELS_PATH`, then `ML_MODEL_DIR`, and defaults to `/models`. Keep checkpoints outside this source directory. The pinned dependencies use the CPU PyTorch wheel. To use CUDA, install a compatible CUDA-enabled PyTorch build instead and set `ML_DEVICE=cuda`; `auto` selects CUDA only when it is available.

The API has no user authentication and is intended to be reachable only from the private application network. Do not publish its port directly to the internet.

## Routes

* `GET /health/live` - process liveness.
* `GET /health/ready` - returns 200 only when both compatible model/checkpoint pairs are ready; otherwise 503 with each missing or invalid model reason.
* `GET /v1/models` - reports readiness and validated metadata for each model.
* `GET /v1/evaluation` - reports matching held-out evaluation files; returns 404 when none exist and 409 when a report is invalid or stale.
* `POST /v1/analyze` - runs each ready model and returns actual classification output and segmentation class counts.
* `POST /v1/preview?slice_index=N&overlay=false` - accepts multipart `file`, returns a PNG slice and slice-count headers. `overlay=true` requires a ready segmentation model.
* `POST /predict/classification` and `POST /predict/segmentation` - lower-level multipart prediction routes using the field `file`.

Uploads accept JPG, JPEG, PNG, DICOM (`.dcm`/`.dicom`), NIfTI (`.nii`), and gzip-compressed NIfTI (`.nii.gz`), with a 100 MiB and 2-million-voxel limit. The service checks NIfTI/DICOM dimensions before materializing pixel data, uses temporary files that are cleaned automatically, and never uses submitted names as filesystem paths. Inputs are min-max normalized independently. NIfTI slice indices follow the stored third volume axis; images are not reoriented or resampled. Classification uses the middle slice, center-crops it square, and resizes to 224x224. A 2D segmentation checkpoint accepts 2D images only; a 3D checkpoint accepts 3D volumes and 2D inputs as single-slice volumes.

After adding or replacing checkpoint files in a running service, restart `ml-api` so the model registry loads the new artifacts.

## Dataset manifests and training

No datasets are downloaded or bundled. Prepare labeled data and CSV manifests:

* Classifier manifest: header `image,label`; one row per image. Paths may be absolute or relative to the CSV. Labels must match the ordered `--classes` list.
* Segmentation manifest: header `image,mask`; each image must have a paired mask with matching dimensions. Masks must contain integer class IDs from `0` through `N-1`, with `0` normally reserved for background. Supply `--spatial-dims 2` for 2D data or `3` for volumes.

Training seeds Python, NumPy, and PyTorch (without random augmentation) and writes a state-dictionary checkpoint with matching metadata:

```powershell
python .\ml-service\train_classifier.py --manifest .\data\train.csv --classes "normal,abnormal" --epochs 10 --seed 17 --output-dir C:\path\to\trained-models
python .\ml-service\train_segmentation.py --manifest .\data\segmentation.csv --classes "background,lesion" --spatial-dims 3 --epochs 10 --seed 17 --output-dir C:\path\to\trained-models
```

The scripts do not split data or claim validation performance. Review dataset provenance, class order, preprocessing, and dimensions before training.

| Task | Checkpoint | Metadata |
| --- | --- | --- |
| Classification | `classifier.pt` | `classifier.json` |
| Segmentation | `segmentation.pt` | `segmentation.json` |

Metadata records the task, architecture, input channels, classes, preprocessing or spatial dimensions, seed, epochs, and training-row count. Checkpoints are loaded as safe PyTorch state dictionaries with strict parameter matching.

## Evaluation

Evaluation requires a separate labeled manifest, a compatible trained checkpoint, a declared dataset/version, and an independent held-out test split. Reports include a SHA-256 fingerprint of the evaluated checkpoint; the API serves a report only while that fingerprint matches the current checkpoint.

```powershell
python .\ml-service\evaluate.py --task classifier --manifest .\data\heldout.csv --model-dir C:\path\to\trained-models --dataset-name "Research dataset" --dataset-version "release-1" --split held-out-test --output C:\path\to\trained-models\classifier-evaluation.json
python .\ml-service\evaluate.py --task segmentation --manifest .\data\heldout-segmentation.csv --model-dir C:\path\to\trained-models --dataset-name "Research dataset" --dataset-version "release-1" --split held-out-test --output C:\path\to\trained-models\segmentation-evaluation.json
```

Classification reports sample count, accuracy, and macro F1. Segmentation reports evaluated pixel/voxel count, accuracy, macro F1, and class-wise/macro Dice. The split and dataset descriptions are researcher-provided and do not independently verify data provenance or study design. The scripts do not generate example metrics or fetch data.

## Tests

From `ml-service`, run `python -m pytest -q`. A syntax-only check can be run with `python -m compileall -q .`.
