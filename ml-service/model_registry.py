from __future__ import annotations

import hashlib
import json
import logging
import os
from pathlib import Path
from typing import Any

import torch
from torch import nn

from models import ImageClassifier, build_segmentation_model

MODEL_SPECS = {
    "classifier": ("classifier.pt", "classifier.json", "synapse_cnn_v1"),
    "segmentation": ("segmentation.pt", "segmentation.json", "monai_unet_v1"),
}
LOGGER = logging.getLogger(__name__)


class ModelRegistry:
    def __init__(self, model_dir: str | Path | None = None) -> None:
        configured_model_dir = (
            model_dir
            or os.environ.get("SYNAPSE_MODELS_PATH")
            or os.environ.get("ML_MODEL_DIR")
            or "/models"
        )
        self.model_dir = Path(configured_model_dir)
        requested_device = os.environ.get("ML_DEVICE", "auto").lower()
        if requested_device not in {"auto", "cpu", "cuda"}:
            raise ValueError("ML_DEVICE must be 'auto', 'cpu', or 'cuda'.")
        if requested_device == "cuda" and not torch.cuda.is_available():
            raise RuntimeError("ML_DEVICE is set to 'cuda', but CUDA is not available.")
        self.device = torch.device(
            "cuda" if requested_device != "cpu" and torch.cuda.is_available() else "cpu"
        )
        self._models: dict[str, nn.Module] = {}
        self._metadata: dict[str, dict[str, Any]] = {}
        self._statuses: dict[str, dict[str, Any]] = {}
        self._checkpoint_hashes: dict[str, str] = {}

    def _load(self, name: str) -> dict[str, Any]:
        if name in self._statuses:
            return self._statuses[name]

        weights_name, metadata_name, architecture = MODEL_SPECS[name]
        weights_path = self.model_dir / weights_name
        metadata_path = self.model_dir / metadata_name
        if not weights_path.is_file():
            return self._set_status(name, "not_ready", f"Missing checkpoint: {weights_name}.")
        if not metadata_path.is_file():
            return self._set_status(name, "not_ready", f"Missing metadata: {metadata_name}.")
        try:
            metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
            self._validate_metadata(name, metadata, architecture)
            model = self._build(name, metadata)
            checkpoint_hash = self._hash_file(weights_path)
            state = torch.load(weights_path, map_location=self.device, weights_only=True)
            if not isinstance(state, dict) or not all(isinstance(key, str) for key in state):
                raise ValueError("Checkpoint must contain a state dictionary.")
            model.load_state_dict(state, strict=True)
            model.to(self.device)
            model.eval()
            if self._hash_file(weights_path) != checkpoint_hash:
                raise ValueError("Checkpoint changed while it was being loaded.")
        except Exception:
            LOGGER.exception("Unable to load configured %s model from %s.", name, self.model_dir)
            return self._set_status(name, "not_ready", "Checkpoint or metadata is invalid or incompatible.")

        metadata["checkpoint_sha256"] = checkpoint_hash
        self._models[name] = model
        self._metadata[name] = metadata
        self._checkpoint_hashes[name] = checkpoint_hash
        return self._set_status(name, "ready", None)

    @staticmethod
    def _hash_file(path: Path) -> str:
        digest = hashlib.sha256()
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(chunk)
        return digest.hexdigest()

    @staticmethod
    def _validate_metadata(name: str, metadata: Any, architecture: str) -> None:
        if (
            not isinstance(metadata, dict)
            or metadata.get("format_version") != 1
            or metadata.get("task") != name
        ):
            raise ValueError("Metadata format version or task does not match the model.")
        if metadata.get("architecture") != architecture or metadata.get("input_channels") != 1:
            raise ValueError("Unsupported architecture or input channel count.")
        names = metadata.get("class_names")
        count = metadata.get("num_classes")
        if (
            not isinstance(count, int)
            or count < 2
            or not isinstance(names, list)
            or len(names) != count
            or not all(isinstance(label, str) and label for label in names)
            or len(set(names)) != len(names)
        ):
            raise ValueError("Class metadata is invalid.")
        if name == "segmentation" and metadata.get("spatial_dims") not in {2, 3}:
            raise ValueError("Segmentation spatial_dims must be 2 or 3.")

    @staticmethod
    def _build(name: str, metadata: dict[str, Any]) -> nn.Module:
        if name == "classifier":
            return ImageClassifier(metadata["num_classes"])
        return build_segmentation_model(metadata)

    def _set_status(self, name: str, status: str, detail: str | None) -> dict[str, Any]:
        result: dict[str, Any] = {"status": status}
        if detail:
            result["detail"] = detail
        if status == "ready":
            result["metadata"] = self._metadata[name]
        self._statuses[name] = result
        return result

    def status(self, name: str) -> dict[str, Any]:
        return dict(self._load(name))

    def ready_models(self) -> dict[str, dict[str, Any]]:
        return {name: self.status(name) for name in MODEL_SPECS}

    def get(self, name: str) -> tuple[nn.Module, dict[str, Any]] | None:
        status = self._load(name)
        if status["status"] != "ready":
            return None
        return self._models[name], self._metadata[name]

    def checkpoint_hash(self, name: str) -> str | None:
        if self._load(name)["status"] != "ready":
            return None
        return self._checkpoint_hashes[name]

