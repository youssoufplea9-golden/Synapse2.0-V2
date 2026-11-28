from __future__ import annotations

import json
import logging
import math
from datetime import datetime
from typing import Any

import numpy as np
import torch
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import Response
from starlette.concurrency import run_in_threadpool

from image_io import (
    classifier_input,
    decode_image,
    encode_preview,
    read_upload,
    segmentation_input,
    volume_slice,
)
from model_registry import MODEL_SPECS, ModelRegistry

LOGGER = logging.getLogger(__name__)
app = FastAPI(title="Synapse ML Service", version="1.0.0")
registry = ModelRegistry()


@app.get("/health/live")
def liveness() -> dict[str, str]:
    return {"status": "alive"}


@app.get("/health/ready")
def readiness() -> dict[str, Any]:
    models = registry.ready_models()
    if any(entry["status"] != "ready" for entry in models.values()):
        raise HTTPException(
            status_code=503,
            detail={"status": "not_ready", "device": str(registry.device), "models": models},
        )
    return {"status": "ready", "device": str(registry.device), "models": models}


@app.get("/v1/models")
def model_metadata() -> dict[str, Any]:
    return {"device": str(registry.device), "models": registry.ready_models()}


def _validate_evaluation_report(task: str, report: Any) -> dict[str, Any]:
    if not isinstance(report, dict) or report.get("task") != task:
        raise ValueError("Report task is missing or does not match its filename.")
    if (
        not isinstance(report.get("samples"), int)
        or isinstance(report.get("samples"), bool)
        or report["samples"] < 1
    ):
        raise ValueError("Report sample count is invalid.")
    dataset = report.get("dataset")
    if (
        not isinstance(dataset, dict)
        or not isinstance(dataset.get("name"), str)
        or not dataset["name"].strip()
        or not isinstance(dataset.get("version"), str)
        or not dataset["version"].strip()
        or dataset.get("split") != "held-out-test"
    ):
        raise ValueError("Report must identify its dataset, version, and held-out-test split.")
    loaded = registry.get(task)
    if loaded is None:
        raise ValueError("Report model checkpoint is not ready.")
    _, metadata = loaded
    expected_hash = metadata["checkpoint_sha256"]
    if report.get("checkpoint_sha256") != expected_hash:
        raise ValueError("Report does not match the currently loaded model checkpoint.")
    generated_at = report.get("generated_at")
    if not isinstance(generated_at, str):
        raise ValueError("Report generation timestamp is missing.")
    try:
        timestamp = datetime.fromisoformat(generated_at.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError("Report generation timestamp is invalid.") from exc
    if timestamp.tzinfo is None:
        raise ValueError("Report generation timestamp must include a timezone.")
    metrics = report.get("metrics")
    required = {"accuracy", "macro_f1"}
    if task == "segmentation":
        required.add("macro_dice")
    if not isinstance(metrics, dict) or not required.issubset(metrics):
        raise ValueError("Report metrics are incomplete.")
    for metric in required:
        value = metrics[metric]
        if (
            not isinstance(value, (int, float))
            or isinstance(value, bool)
            or not math.isfinite(value)
            or not 0 <= value <= 1
        ):
            raise ValueError(f"Report metric {metric} is invalid.")
    verified_metrics: dict[str, Any] = {
        "accuracy": metrics["accuracy"],
        "macro_f1": metrics["macro_f1"],
    }
    per_class_dice = metrics.get("per_class_dice")
    if task == "segmentation":
        if (
            not isinstance(per_class_dice, dict)
            or not per_class_dice
            or any(
                not isinstance(value, (int, float))
                or isinstance(value, bool)
                or not math.isfinite(value)
                or not 0 <= value <= 1
                for value in per_class_dice.values()
            )
        ):
            raise ValueError("Per-class Dice scores are invalid.")
        if set(per_class_dice) != set(metadata["class_names"]):
            raise ValueError("Per-class Dice labels do not match the checkpoint metadata.")
        verified_metrics["macro_dice"] = metrics["macro_dice"]
        verified_metrics["per_class_dice"] = per_class_dice
    pixels_or_voxels = metrics.get("pixels_or_voxels")
    if pixels_or_voxels is not None:
        if (
            not isinstance(pixels_or_voxels, int)
            or isinstance(pixels_or_voxels, bool)
            or pixels_or_voxels < 1
        ):
            raise ValueError("Evaluation pixel/voxel count is invalid.")
        verified_metrics["pixels_or_voxels"] = pixels_or_voxels
    return {
        "task": task,
        "samples": report["samples"],
        "dataset": {
            "name": dataset["name"],
            "version": dataset["version"],
            "split": dataset["split"],
        },
        "checkpoint_sha256": expected_hash,
        "generated_at": generated_at,
        "metrics": verified_metrics,
    }


@app.get("/v1/evaluation")
def evaluation_reports() -> dict[str, Any]:
    reports = []
    invalid_tasks = []
    for task in MODEL_SPECS:
        report_path = registry.model_dir / f"{task}-evaluation.json"
        if not report_path.is_file():
            continue
        try:
            if report_path.stat().st_size > 1024 * 1024:
                raise ValueError("Evaluation report exceeds the 1 MiB limit.")
            report = json.loads(report_path.read_text(encoding="utf-8"))
            reports.append(_validate_evaluation_report(task, report))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError, ValueError, TypeError):
            LOGGER.exception("Ignoring invalid evaluation report for %s.", task)
            invalid_tasks.append(task)

    if invalid_tasks:
        raise HTTPException(
            status_code=409,
            detail={"status": "invalid_evaluation", "tasks": invalid_tasks},
        )
    if not reports:
        raise HTTPException(
            status_code=404,
            detail={"status": "no_evaluation", "message": "No verified held-out evaluation report is available."},
        )
    return {"reports": reports}


def _require_model(name: str) -> tuple[torch.nn.Module, dict[str, Any]]:
    loaded = registry.get(name)
    if loaded is None:
        raise HTTPException(
            status_code=503,
            detail={"status": "not_ready", "model": name, "model_status": registry.status(name)},
        )
    return loaded


def _classify_image(image: np.ndarray, model: torch.nn.Module, metadata: dict[str, Any]) -> dict[str, Any]:
    tensor = torch.from_numpy(classifier_input(image)).to(registry.device)
    with torch.inference_mode():
        probabilities = torch.softmax(model(tensor), dim=1)[0].cpu().numpy()
    names = metadata["class_names"]
    predicted = int(probabilities.argmax())
    return {
        "prediction": names[predicted],
        "class_index": predicted,
        "probabilities": {name: float(probabilities[index]) for index, name in enumerate(names)},
    }


def _segment_image(
    image: np.ndarray,
    model: torch.nn.Module,
    metadata: dict[str, Any],
) -> np.ndarray:
    input_array, original_shape = segmentation_input(image, metadata["spatial_dims"])
    tensor = torch.from_numpy(input_array).to(registry.device)
    with torch.inference_mode():
        mask = model(tensor).argmax(dim=1)[0].cpu().numpy()
    if metadata["spatial_dims"] == 2:
        return mask[: original_shape[0], : original_shape[1]]
    if image.ndim == 2:
        return mask[0, : original_shape[0], : original_shape[1]]
    return mask[: original_shape[0], : original_shape[1], : original_shape[2]]


@app.post("/v1/analyze")
async def analyze(file: UploadFile = File(...)) -> dict[str, Any]:
    classifier = registry.get("classifier")
    segmentation = registry.get("segmentation")
    if classifier is None and segmentation is None:
        raise HTTPException(
            status_code=503,
            detail={"status": "not_ready", "models": registry.ready_models()},
        )

    content, suffix = await read_upload(file)
    image = await run_in_threadpool(decode_image, content, suffix)
    results: dict[str, Any] = {}
    versions: dict[str, str] = {}

    if classifier is not None:
        model, metadata = classifier
        results["classification"] = await run_in_threadpool(_classify_image, image, model, metadata)
        versions["classifier"] = metadata["checkpoint_sha256"]

    if segmentation is not None:
        model, metadata = segmentation
        mask = await run_in_threadpool(_segment_image, image, model, metadata)
        names = metadata["class_names"]
        counts = np.bincount(mask.ravel(), minlength=len(names))
        results["segmentation"] = {
            "shape": list(mask.shape),
            "class_voxels": {name: int(counts[index]) for index, name in enumerate(names)},
        }
        versions["segmentation"] = metadata["checkpoint_sha256"]

    return {
        "device": str(registry.device),
        "results": results,
        "model_versions": versions,
    }


@app.post("/v1/preview")
async def preview(
    file: UploadFile = File(...),
    slice_index: int = 0,
    overlay: bool = False,
) -> Response:
    content, suffix = await read_upload(file)
    image = await run_in_threadpool(decode_image, content, suffix)
    plane = volume_slice(image, slice_index)
    mask = None
    overlay_available = False

    if overlay:
        model, metadata = _require_model("segmentation")
        mask = await run_in_threadpool(_segment_image, image, model, metadata)
        mask = volume_slice(mask, slice_index)
        overlay_available = True

    png = await run_in_threadpool(encode_preview, plane, mask)
    slice_count = image.shape[0] if image.ndim == 3 else 1
    return Response(
        content=png,
        media_type="image/png",
        headers={
            "Cache-Control": "no-store",
            "X-Slice-Index": str(slice_index),
            "X-Slice-Count": str(slice_count),
            "X-Overlay-Available": str(overlay_available).lower(),
        },
    )


@app.post("/predict/classification")
async def classify(file: UploadFile = File(...)) -> dict[str, Any]:
    model, metadata = _require_model("classifier")
    content, suffix = await read_upload(file)
    image = await run_in_threadpool(decode_image, content, suffix)
    result = await run_in_threadpool(_classify_image, image, model, metadata)
    return {**result, "checkpoint_sha256": metadata["checkpoint_sha256"]}


@app.post("/predict/segmentation")
async def segment(file: UploadFile = File(...)) -> dict[str, Any]:
    model, metadata = _require_model("segmentation")
    content, suffix = await read_upload(file)
    image = await run_in_threadpool(decode_image, content, suffix)
    mask = await run_in_threadpool(_segment_image, image, model, metadata)
    return {
        "shape": list(mask.shape),
        "class_names": metadata["class_names"],
        "mask": mask.astype(np.int32).tolist(),
        "checkpoint_sha256": metadata["checkpoint_sha256"],
    }
