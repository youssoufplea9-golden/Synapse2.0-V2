import asyncio
import io

import cv2
import numpy as np
import pytest
from fastapi import HTTPException
from starlette.datastructures import UploadFile

from image_io import (
    classifier_input,
    decode_image,
    encode_preview,
    normalize,
    read_upload,
    segmentation_input,
    volume_slice,
)


def test_normalization_and_classifier_preprocessing_are_finite() -> None:
    assert np.array_equal(normalize(np.ones((4, 4), dtype=np.float32)), np.zeros((4, 4)))
    processed = classifier_input(np.arange(35, dtype=np.float32).reshape(5, 7))
    assert processed.shape == (1, 1, 224, 224)
    assert np.isfinite(processed).all()
    assert processed.min() >= 0 and processed.max() <= 1


def test_segmentation_padding_preserves_spatial_shape() -> None:
    image = np.ones((5, 7), dtype=np.float32)
    tensor, shape = segmentation_input(image, spatial_dims=2)
    assert tensor.shape == (1, 1, 8, 8)
    assert shape == (5, 7)

    volume = np.ones((3, 5, 7), dtype=np.float32)
    tensor, shape = segmentation_input(volume, spatial_dims=3)
    assert tensor.shape == (1, 1, 3, 8, 8)
    assert shape == (3, 5, 7)


def test_segmentation_3d_model_accepts_single_image_as_one_slice() -> None:
    tensor, shape = segmentation_input(np.ones((5, 7), dtype=np.float32), spatial_dims=3)
    assert tensor.shape == (1, 1, 1, 8, 8)
    assert shape == (1, 5, 7)


def test_upload_rejects_unsupported_extensions() -> None:
    upload = UploadFile(filename="payload.txt", file=io.BytesIO(b"not an image"))
    with pytest.raises(HTTPException) as error:
        asyncio.run(read_upload(upload))
    assert error.value.status_code == 415


def test_upload_size_limit_is_enforced(monkeypatch) -> None:
    monkeypatch.setattr("image_io.MAX_UPLOAD_BYTES", 4)
    upload = UploadFile(filename="scan.png", file=io.BytesIO(b"12345"))
    with pytest.raises(HTTPException) as error:
        asyncio.run(read_upload(upload))
    assert error.value.status_code == 413


def test_preview_slice_and_overlay_encode_as_png() -> None:
    image = np.array([[0, 1], [1, 0]], dtype=np.float32)
    mask = np.array([[0, 1], [2, 0]], dtype=np.int32)
    assert np.array_equal(volume_slice(np.stack([image, image]), 1), image)
    with pytest.raises(HTTPException):
        volume_slice(image, 1)

    encoded = encode_preview(image, mask)
    decoded = cv2.imdecode(np.frombuffer(encoded, dtype=np.uint8), cv2.IMREAD_COLOR)
    assert decoded is not None
    assert decoded.shape == (2, 2, 3)
    assert not np.array_equal(decoded[0, 1], np.repeat(decoded[0, 1, :1], 3))


def test_decode_rejects_images_above_voxel_limit_before_decode() -> None:
    image = np.zeros((1415, 1415), dtype=np.uint8)
    success, encoded = cv2.imencode(".png", image)
    assert success
    with pytest.raises(HTTPException) as error:
        decode_image(encoded.tobytes(), ".png")
    assert error.value.status_code == 413
