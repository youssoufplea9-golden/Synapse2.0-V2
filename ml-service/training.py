from __future__ import annotations

import csv
import json
import os
import random
from pathlib import Path
from typing import Any

import numpy as np
import torch


def read_manifest(path: str | Path, required_columns: set[str]) -> list[dict[str, str]]:
    manifest_path = Path(path).resolve()
    with manifest_path.open(newline="", encoding="utf-8-sig") as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames is None or not required_columns.issubset(reader.fieldnames):
            expected = ", ".join(sorted(required_columns))
            raise ValueError(f"Manifest must contain columns: {expected}")
        rows = []
        for line_number, row in enumerate(reader, start=2):
            if any(not (row.get(column) or "").strip() for column in required_columns):
                raise ValueError(f"Manifest row {line_number} has an empty required value.")
            resolved = dict(row)
            for column in ("image", "mask"):
                if column in required_columns:
                    candidate = Path(resolved[column])
                    resolved[column] = str((manifest_path.parent / candidate).resolve() if not candidate.is_absolute() else candidate)
                    if not Path(resolved[column]).is_file():
                        raise ValueError(f"Manifest row {line_number} references a missing {column} file.")
            rows.append(resolved)
    if not rows:
        raise ValueError("Manifest contains no training examples.")
    return rows


def class_names_from_csv(value: str) -> list[str]:
    names = [name.strip() for name in value.split(",")]
    if len(names) < 2 or any(not name for name in names) or len(set(names)) != len(names):
        raise ValueError("Provide at least two unique, non-empty class names separated by commas.")
    return names


def seed_everything(seed: int) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)
    torch.backends.cudnn.benchmark = False
    torch.backends.cudnn.deterministic = True


def training_device() -> torch.device:
    return torch.device("cuda" if torch.cuda.is_available() else "cpu")


def save_model(
    model: torch.nn.Module,
    output_dir: str | Path,
    stem: str,
    metadata: dict[str, Any],
) -> None:
    destination = Path(output_dir)
    destination.mkdir(parents=True, exist_ok=True)
    weight_path = destination / f"{stem}.pt"
    metadata_path = destination / f"{stem}.json"
    weights_tmp = destination / f".{stem}.pt.tmp"
    metadata_tmp = destination / f".{stem}.json.tmp"
    torch.save(model.state_dict(), weights_tmp)
    metadata_tmp.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    os.replace(weights_tmp, weight_path)
    os.replace(metadata_tmp, metadata_path)
