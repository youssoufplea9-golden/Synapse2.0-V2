from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import DataLoader, Dataset

from image_io import classifier_input, decode_image
from models import ImageClassifier
from training import class_names_from_csv, read_manifest, save_model, seed_everything, training_device


def image_from_path(path: str) -> np.ndarray:
    source = Path(path)
    suffix = ".nii.gz" if source.name.lower().endswith(".nii.gz") else source.suffix.lower()
    return decode_image(source.read_bytes(), suffix)


class ClassificationDataset(Dataset[tuple[torch.Tensor, torch.Tensor]]):
    def __init__(self, rows: list[dict[str, str]], class_names: list[str]) -> None:
        self.rows = rows
        self.class_indices = {name: index for index, name in enumerate(class_names)}
        unknown = sorted({row["label"] for row in rows} - self.class_indices.keys())
        if unknown:
            raise ValueError(f"Manifest contains labels not listed in --classes: {unknown}")

    def __len__(self) -> int:
        return len(self.rows)

    def __getitem__(self, index: int) -> tuple[torch.Tensor, torch.Tensor]:
        row = self.rows[index]
        image = classifier_input(image_from_path(row["image"]))[0]
        return torch.from_numpy(image), torch.tensor(self.class_indices[row["label"]], dtype=torch.long)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train the service's 2D image classifier.")
    parser.add_argument("--manifest", required=True, help="CSV with image,label columns; image paths are relative to the CSV.")
    parser.add_argument("--classes", required=True, help="Ordered class names, comma-separated.")
    parser.add_argument("--output-dir", required=True, help="Directory outside source for checkpoint and metadata.")
    parser.add_argument("--epochs", type=int, default=10)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--seed", type=int, default=17)
    args = parser.parse_args()
    if args.epochs < 1 or args.batch_size < 1:
        parser.error("--epochs and --batch-size must be positive.")

    class_names = class_names_from_csv(args.classes)
    rows = read_manifest(args.manifest, {"image", "label"})
    seed_everything(args.seed)
    generator = torch.Generator().manual_seed(args.seed)
    loader = DataLoader(
        ClassificationDataset(rows, class_names),
        batch_size=args.batch_size,
        shuffle=True,
        num_workers=0,
        generator=generator,
    )
    device = training_device()
    model = ImageClassifier(len(class_names)).to(device)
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
    save_model(
        model,
        args.output_dir,
        "classifier",
        {
            "format_version": 1,
            "task": "classifier",
            "architecture": "synapse_cnn_v1",
            "input_channels": 1,
            "num_classes": len(class_names),
            "class_names": class_names,
            "input_size": [224, 224],
            "seed": args.seed,
            "epochs": args.epochs,
            "trained_samples": len(rows),
        },
    )
    print(f"Saved trained classifier and metadata to {args.output_dir}")


if __name__ == "__main__":
    main()
