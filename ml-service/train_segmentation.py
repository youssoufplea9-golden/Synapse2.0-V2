from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import DataLoader, Dataset

from image_io import decode_image, segmentation_input
from models import build_segmentation_model
from training import class_names_from_csv, read_manifest, save_model, seed_everything, training_device


def image_from_path(path: str) -> np.ndarray:
    source = Path(path)
    suffix = ".nii.gz" if source.name.lower().endswith(".nii.gz") else source.suffix.lower()
    return decode_image(source.read_bytes(), suffix)


class SegmentationDataset(Dataset[tuple[torch.Tensor, torch.Tensor]]):
    def __init__(self, rows: list[dict[str, str]], spatial_dims: int, num_classes: int) -> None:
        self.rows = rows
        self.spatial_dims = spatial_dims
        self.num_classes = num_classes

    def __len__(self) -> int:
        return len(self.rows)

    def __getitem__(self, index: int) -> tuple[torch.Tensor, torch.Tensor]:
        row = self.rows[index]
        image = image_from_path(row["image"])
        mask = image_from_path(row["mask"])
        if image.shape != mask.shape:
            raise ValueError(f"Image and mask dimensions differ in manifest row {index + 2}.")
        input_array, spatial_shape = segmentation_input(image, self.spatial_dims)
        if self.spatial_dims == 3 and mask.ndim == 2:
            mask = mask[None, :, :]
        if len(spatial_shape) == 2:
            pad_h, pad_w = (-spatial_shape[0]) % 4, (-spatial_shape[1]) % 4
            padded_mask = np.pad(mask, ((0, pad_h), (0, pad_w)))
            label_shape = padded_mask.shape
        else:
            pad_h, pad_w = (-spatial_shape[1]) % 4, (-spatial_shape[2]) % 4
            padded_mask = np.pad(mask, ((0, 0), (0, pad_h), (0, pad_w)))
            label_shape = padded_mask.shape
        rounded = np.rint(padded_mask)
        if not np.allclose(padded_mask, rounded):
            raise ValueError(f"Segmentation mask in manifest row {index + 2} must contain integer class IDs.")
        if rounded.min() < 0 or rounded.max() >= self.num_classes:
            raise ValueError(
                f"Segmentation mask in manifest row {index + 2} has class IDs outside 0..{self.num_classes - 1}."
            )
        return (
            torch.from_numpy(input_array[0]),
            torch.from_numpy(rounded.reshape(label_shape).astype(np.int64)),
        )


def main() -> None:
    parser = argparse.ArgumentParser(description="Train the service's MONAI U-Net segmentation model.")
    parser.add_argument("--manifest", required=True, help="CSV with image,mask columns; paths are relative to the CSV.")
    parser.add_argument("--classes", required=True, help="Ordered class names; mask values must be IDs 0..N-1.")
    parser.add_argument("--spatial-dims", type=int, choices=(2, 3), required=True)
    parser.add_argument("--output-dir", required=True, help="Directory outside source for checkpoint and metadata.")
    parser.add_argument("--epochs", type=int, default=10)
    parser.add_argument("--seed", type=int, default=17)
    args = parser.parse_args()
    if args.epochs < 1:
        parser.error("--epochs must be positive.")

    class_names = class_names_from_csv(args.classes)
    rows = read_manifest(args.manifest, {"image", "mask"})
    seed_everything(args.seed)
    loader = DataLoader(
        SegmentationDataset(rows, args.spatial_dims, len(class_names)),
        batch_size=1,
        shuffle=True,
        num_workers=0,
        generator=torch.Generator().manual_seed(args.seed),
    )
    device = training_device()
    metadata = {
        "format_version": 1,
        "task": "segmentation",
        "architecture": "monai_unet_v1",
        "input_channels": 1,
        "num_classes": len(class_names),
        "class_names": class_names,
        "spatial_dims": args.spatial_dims,
        "seed": args.seed,
        "epochs": args.epochs,
        "trained_samples": len(rows),
    }
    model = build_segmentation_model(metadata).to(device)
    optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)
    loss_fn = torch.nn.CrossEntropyLoss()
    model.train()
    for _ in range(args.epochs):
        for images, labels in loader:
            images, labels = images.to(device), labels.to(device)
            optimizer.zero_grad(set_to_none=True)
            loss = loss_fn(model(images), labels)
            loss.backward()
            optimizer.step()

    model.to("cpu")
    save_model(model, args.output_dir, "segmentation", metadata)
    print(f"Saved trained segmentation model and metadata to {args.output_dir}")


if __name__ == "__main__":
    main()
