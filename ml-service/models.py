from __future__ import annotations

from typing import Any

import torch
from torch import nn
from monai.networks.nets import UNet


class ImageClassifier(nn.Module):
    def __init__(self, num_classes: int) -> None:
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv2d(1, 16, kernel_size=3, padding=1),
            nn.BatchNorm2d(16),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(16, 32, kernel_size=3, padding=1),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(32, 64, kernel_size=3, padding=1),
            nn.BatchNorm2d(64),
            nn.ReLU(inplace=True),
            nn.AdaptiveAvgPool2d(1),
            nn.Flatten(),
        )
        self.classifier = nn.Linear(64, num_classes)

    def forward(self, image: torch.Tensor) -> torch.Tensor:
        return self.classifier(self.features(image))


def build_segmentation_model(metadata: dict[str, Any]) -> nn.Module:
    spatial_dims = metadata["spatial_dims"]
    channels = (16, 32, 64)
    strides = (2, 2) if spatial_dims == 2 else (1, 2, 2)
    return UNet(
        spatial_dims=spatial_dims,
        in_channels=1,
        out_channels=metadata["num_classes"],
        channels=channels,
        strides=strides,
        num_res_units=2,
    )


def model_state(model: nn.Module) -> dict[str, torch.Tensor]:
    return model.state_dict()

