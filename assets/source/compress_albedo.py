"""Verify browser albedo compression against the original decoded JPEG pixels."""

from array import array
from math import log10
from pathlib import Path

import bpy

root = Path(__file__).resolve().parents[2]
directory = root / "public" / "assets" / "finishes"
for name in ("marble", "travertine", "walnut"):
    source = directory / f"{name}-color.jpg"
    destination = directory / f"{name}-color.webp"
    image = bpy.data.images.load(str(source))
    original = array("f", [0]) * len(image.pixels)
    image.pixels.foreach_get(original)
    image.file_format = "WEBP"
    image.filepath_raw = str(destination)
    image.save(quality=92)
    bpy.data.images.remove(image)
    candidate = bpy.data.images.load(str(destination))
    decoded = array("f", [0]) * len(candidate.pixels)
    candidate.pixels.foreach_get(decoded)
    bpy.data.images.remove(candidate)
    assert len(original) == len(decoded)
    offsets = range(0, len(original), 16)
    mse = sum((original[i + c] - decoded[i + c]) ** 2 for i in offsets for c in range(3)) / (len(offsets) * 3)
    psnr = -10 * log10(max(mse, 1e-12))
    before, after = source.stat().st_size, destination.stat().st_size
    print(f"{name}: {before} -> {after} bytes, {psnr:.2f} dB")
    if after > before * .90 or psnr < 36:
        destination.unlink()
