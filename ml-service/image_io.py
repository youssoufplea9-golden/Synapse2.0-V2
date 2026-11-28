from __future__ import annotations

import tempfile
import math
from io import BytesIO
from pathlib import Path

import cv2
import nibabel as nib
import numpy as np
import pydicom
from fastapi import HTTPException, UploadFile
from PIL import Image as PILImage

SUPPORTED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".dcm", ".dicom", ".nii", ".nii.gz"}
MAX_UPLOAD_BYTES = 100 * 1024 * 1024
MAX_VOXELS = 2_000_000
OVERLAY_COLORS = (
    (40, 190, 255),
    (255, 100, 80),
    (80, 220, 100),
    (210, 90, 230),
    (40, 220, 220),
    (255, 180, 50),
)


async def read_upload(upload: UploadFile) -> tuple[bytes, str]:
    name = upload.filename or ""
    lower_name = name.lower()
    suffix = ".nii.gz" if lower_name.endswith(".nii.gz") else Path(lower_name).suffix
    if suffix not in SUPPORTED_EXTENSIONS:
        raise HTTPException(status_code=415, detail="Supported inputs are JPG, JPEG, PNG, DICOM, NIfTI, and NIfTI.gz.")

    content = bytearray()
    while True:
        chunk = await upload.read(1024 * 1024)
        if not chunk:
            break
        content.extend(chunk)
        if len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Uploaded file exceeds the 100 MiB limit.")
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    return bytes(content), suffix


def decode_image(content: bytes, suffix: str) -> np.ndarray:
    try:
        with tempfile.TemporaryDirectory(prefix="synapse-ml-") as directory:
            path = Path(directory) / f"upload{suffix}"
            path.write_bytes(content)
            if suffix in {".jpg", ".jpeg", ".png"}:
                with PILImage.open(BytesIO(content)) as header:
                    if header.width * header.height > MAX_VOXELS:
                        raise HTTPException(
                            status_code=413,
                            detail="Decoded image exceeds the 2 million voxel limit.",
                        )
                decoded = cv2.imdecode(np.frombuffer(content, dtype=np.uint8), cv2.IMREAD_GRAYSCALE)
                if decoded is None:
                    raise ValueError("OpenCV could not decode the image")
                image = decoded.astype(np.float32)
            elif suffix in {".dcm", ".dicom"}:
                dataset = pydicom.dcmread(str(path))
                frame_count = int(getattr(dataset, "NumberOfFrames", 1) or 1)
                expected_voxels = int(dataset.Rows) * int(dataset.Columns) * frame_count
                if expected_voxels > MAX_VOXELS:
                    raise HTTPException(
                        status_code=413,
                        detail="Decoded image exceeds the 2 million voxel limit.",
                    )
                image = dataset.pixel_array
                if frame_count > 1:
                    if image.ndim == 4 and image.shape[-1] in {3, 4}:
                        color_code = cv2.COLOR_RGB2GRAY if image.shape[-1] == 3 else cv2.COLOR_RGBA2GRAY
                        image = np.stack([cv2.cvtColor(frame, color_code) for frame in image])
                elif image.ndim == 3 and image.shape[-1] in {3, 4}:
                    color_code = cv2.COLOR_RGB2GRAY if image.shape[-1] == 3 else cv2.COLOR_RGBA2GRAY
                    image = cv2.cvtColor(image, color_code)
                image = image.astype(np.float32)
            else:
                volume = nib.load(str(path))
                if len(volume.shape) not in {2, 3}:
                    raise HTTPException(
                        status_code=400,
                        detail="NIfTI input must be a 2D image or a 3D volume.",
                    )
                if math.prod(volume.shape) > MAX_VOXELS:
                    raise HTTPException(
                        status_code=413,
                        detail="Decoded image exceeds the 2 million voxel limit.",
                    )
                image = np.asarray(volume.get_fdata(dtype=np.float32))
                if image.ndim == 3:
                    image = np.moveaxis(image, -1, 0)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail="The uploaded file is invalid or could not be decoded.") from exc

    if image.ndim not in {2, 3} or not image.size or image.size > MAX_VOXELS:
        raise HTTPException(status_code=413, detail="Input must be a 2D image or a 3D volume with at most 2 million voxels.")
    if not np.isfinite(image).all():
        raise HTTPException(status_code=400, detail="Input contains non-finite pixel values.")
    return np.ascontiguousarray(image, dtype=np.float32)


def normalize(image: np.ndarray) -> np.ndarray:
    minimum = float(image.min())
    maximum = float(image.max())
    if maximum <= minimum:
        return np.zeros_like(image, dtype=np.float32)
    return ((image - minimum) / (maximum - minimum)).astype(np.float32)


def classifier_input(image: np.ndarray) -> np.ndarray:
    normalized = normalize(image)
    if normalized.ndim == 3:
        normalized = normalized[normalized.shape[0] // 2]
    height, width = normalized.shape
    side = min(height, width)
    top, left = (height - side) // 2, (width - side) // 2
    cropped = normalized[top : top + side, left : left + side]
    resized = cv2.resize(cropped, (224, 224), interpolation=cv2.INTER_AREA)
    return resized[None, None, :, :].astype(np.float32)


def segmentation_input(image: np.ndarray, spatial_dims: int) -> tuple[np.ndarray, tuple[int, ...]]:
    normalized = normalize(image)
    if spatial_dims == 2:
        if normalized.ndim != 2:
            raise HTTPException(status_code=422, detail="This segmentation model accepts 2D images only.")
        spatial_shape = normalized.shape
        tensor = normalized[None, None, :, :]
        pad_h = (-spatial_shape[0]) % 4
        pad_w = (-spatial_shape[1]) % 4
        return np.pad(tensor, ((0, 0), (0, 0), (0, pad_h), (0, pad_w))), spatial_shape
    if normalized.ndim == 2:
        normalized = normalized[None, :, :]
    spatial_shape = normalized.shape
    tensor = normalized[None, None, :, :, :]
    pad_h = (-spatial_shape[1]) % 4
    pad_w = (-spatial_shape[2]) % 4
    padded = np.pad(tensor, ((0, 0), (0, 0), (0, 0), (0, pad_h), (0, pad_w)))
    return padded, spatial_shape


def volume_slice(image: np.ndarray, slice_index: int) -> np.ndarray:
    slice_count = image.shape[0] if image.ndim == 3 else 1
    if not 0 <= slice_index < slice_count:
        raise HTTPException(
            status_code=422,
            detail=f"Slice index must be between 0 and {slice_count - 1}.",
        )
    return image[slice_index] if image.ndim == 3 else image


def encode_preview(image: np.ndarray, mask: np.ndarray | None = None) -> bytes:
    normalized = normalize(image)
    grayscale = np.clip(normalized * 255, 0, 255).astype(np.uint8)
    rendered = cv2.cvtColor(grayscale, cv2.COLOR_GRAY2BGR)
    if mask is not None:
        if mask.shape != image.shape:
            raise ValueError("Segmentation mask must match the preview slice dimensions.")
        overlay = np.zeros_like(rendered)
        for label in np.unique(mask):
            class_index = int(label)
            if class_index > 0:
                overlay[mask == class_index] = OVERLAY_COLORS[(class_index - 1) % len(OVERLAY_COLORS)]
        foreground = np.any(overlay != 0, axis=2)
        rendered[foreground] = cv2.addWeighted(
            rendered[foreground],
            0.55,
            overlay[foreground],
            0.45,
            0,
        )
    encoded, buffer = cv2.imencode(".png", rendered)
    if not encoded:
        raise RuntimeError("The MRI preview could not be encoded as PNG.")
    return buffer.tobytes()
