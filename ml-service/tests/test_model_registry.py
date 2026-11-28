import pytest

from model_registry import ModelRegistry


def test_missing_checkpoint_is_explicitly_not_ready(tmp_path) -> None:
    status = ModelRegistry(tmp_path).status("classifier")
    assert status["status"] == "not_ready"
    assert "Missing checkpoint" in status["detail"]


def test_invalid_device_configuration_fails_explicitly(monkeypatch, tmp_path) -> None:
    monkeypatch.setenv("ML_DEVICE", "gpu")
    with pytest.raises(ValueError, match="ML_DEVICE"):
        ModelRegistry(tmp_path)


def test_model_metadata_rejects_duplicate_class_names() -> None:
    metadata = {
        "format_version": 1,
        "task": "classifier",
        "architecture": "synapse_cnn_v1",
        "input_channels": 1,
        "num_classes": 2,
        "class_names": ["same", "same"],
    }
    with pytest.raises(ValueError, match="Class metadata"):
        ModelRegistry._validate_metadata("classifier", metadata, "synapse_cnn_v1")
