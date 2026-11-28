from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
from datetime import datetime, timezone
from typing import Any

import numpy as np
import torch
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score

from image_io import classifier_input, decode_image, segmentation_input
from model_registry import ModelRegistry
from training import read_manifest


def image_from_path(path: str) -> np.ndarray:
    source = Path(path)
    suffix = ".nii.gz" if source.name.lower().endswith(".nii.gz") else source.suffix.lower()
    return decode_image(source.read_bytes(), suffix)


def classify_evaluation(model: torch.nn.Module, metadata: dict[str, Any], rows: list[dict[str, str]], device: torch.device) -> dict[str, Any]:
    indices = {name: index for index, name in enumerate(metadata["class_names"])}
    unknown = sorted({row["label"] for row in rows} - indices.keys())
    if unknown:
        raise ValueError(f"Evaluation manifest contains unknown labels: {unknown}")
    expected: list[int] = []
    predicted: list[int] = []
    model.eval()
    for row in rows:
        image = image_from_path(row["image"])
        tensor = torch.from_numpy(classifier_input(image)).to(device)
        with torch.inference_mode():
            predicted.append(int(model(tensor).argmax(dim=1).item()))
        expected.append(indices[row["label"]])
    labels = list(range(len(indices)))
    return {
        "task": "classifier",
        "samples": len(rows),
        "accuracy": float(accuracy_score(expected, predicted)),
        "macro_f1": float(f1_score(expected, predicted, labels=labels, average="macro", zero_division=0)),
    }


def segmentation_evaluation(
    model: torch.nn.Module,
    metadata: dict[str, Any],
    rows: list[dict[str, str]],
    device: torch.device,
) -> dict[str, Any]:
    expected: list[np.ndarray] = []
    predicted: list[np.ndarray] = []
    model.eval()
    for index, row in enumerate(rows):
        image = image_from_path(row["image"])
        mask = image_from_path(row["mask"])
        if image.shape != mask.shape:
            raise ValueError(f"Image and mask dimensions differ in evaluation row {index + 2}.")
        input_array, original_shape = segmentation_input(image, metadata["spatial_dims"])
        tensor = torch.from_numpy(input_array).to(device)
        with torch.inference_mode():
            prediction = model(tensor).argmax(dim=1)[0].cpu().numpy()
        if metadata["spatial_dims"] == 2:
            prediction = prediction[: original_shape[0], : original_shape[1]]
        elif image.ndim == 2:
            prediction = prediction[0, : original_shape[0], : original_shape[1]]
        else:
            prediction = prediction[
                : original_shape[0], : original_shape[1], : original_shape[2]
            ]
        if image.ndim == 2 and metadata["spatial_dims"] == 3:
            mask = mask[None, :, :]
        if prediction.shape != mask.shape:
            raise ValueError(f"Prediction and target dimensions differ in evaluation row {index + 2}.")
        rounded = np.rint(mask)
        if not np.allclose(mask, rounded) or rounded.min() < 0 or rounded.max() >= metadata["num_classes"]:
            raise ValueError(f"Evaluation mask row {index + 2} has invalid class IDs.")
        expected.append(rounded.astype(np.int64).ravel())
        predicted.append(prediction.astype(np.int64).ravel())

    y_true = np.concatenate(expected)
    y_pred = np.concatenate(predicted)
    labels = list(range(metadata["num_classes"]))
    matrix = confusion_matrix(y_true, y_pred, labels=labels)
    denominators = matrix.sum(axis=1) + matrix.sum(axis=0)
    dice = [
        float((2 * matrix[index, index]) / denominators[index]) if denominators[index] else 0.0
        for index in labels
    ]
    return {
        "task": "segmentation",
        "samples": len(rows),
        "pixels_or_voxels": int(y_true.size),
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "macro_f1": float(f1_score(y_true, y_pred, labels=labels, average="macro", zero_division=0)),
        "macro_dice": float(np.mean(dice)),
        "per_class_dice": {name: dice[index] for index, name in enumerate(metadata["class_names"])},
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Compute metrics on a labeled evaluation manifest.")
    parser.add_argument("--task", choices=("classifier", "segmentation"), required=True)
    parser.add_argument("--manifest", required=True, help="Classifier CSV: image,label. Segmentation CSV: image,mask.")
    parser.add_argument("--model-dir", required=True, help="Directory containing compatible trained files.")
    parser.add_argument("--dataset-name", required=True, help="Research dataset name; do not include patient identifiers.")
    parser.add_argument("--dataset-version", required=True, help="Dataset release or version.")
    parser.add_argument(
        "--split",
        choices=("held-out-test",),
        required=True,
        help="Evaluate only on an independent held-out test split.",
    )
    parser.add_argument("--output", required=True, help="JSON file to write the computed metrics.")
    args = parser.parse_args()
    if not args.dataset_name.strip() or not args.dataset_version.strip():
        parser.error("--dataset-name and --dataset-version must not be empty.")
    rows = read_manifest(args.manifest, {"image", "label"} if args.task == "classifier" else {"image", "mask"})
    registry = ModelRegistry(args.model_dir)
    loaded = registry.get(args.task)
    if loaded is None:
        raise SystemExit(f"Cannot evaluate: {registry.status(args.task)}")
    model, metadata = loaded
    if args.task == "classifier":
        metrics = classify_evaluation(model, metadata, rows, registry.device)
    else:
        metrics = segmentation_evaluation(model, metadata, rows, registry.device)
    sample_count = metrics.pop("samples")
    metrics.pop("task")
    report = {
        "task": args.task,
        "samples": sample_count,
        "dataset": {
            "name": args.dataset_name.strip(),
            "version": args.dataset_version.strip(),
            "split": args.split,
        },
        "checkpoint_sha256": registry.checkpoint_hash(args.task),
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "metrics": metrics,
    }
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_name(f".{output.name}.tmp")
    temporary.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    os.replace(temporary, output)
    print(json.dumps(report, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
