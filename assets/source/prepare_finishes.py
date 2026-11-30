"""Prepare web PBR maps from the licensed, locally extracted source archives."""

from array import array
from pathlib import Path

import bpy

root = Path(__file__).resolve().parents[2]
source = root / ".preview" / "pbr-source"
output = root / "public" / "assets" / "finishes"
output.mkdir(parents=True, exist_ok=True)


def load(path, size, color=False):
    image = bpy.data.images.load(str(source / path))
    image.colorspace_settings.name = "sRGB" if color else "Non-Color"
    if tuple(image.size) != (size, size):
        image.scale(size, size)
    return image


def save(image, name, format="JPEG"):
    image.file_format = format
    image.filepath_raw = str(output / f"{name}.{'jpg' if format == 'JPEG' else 'png'}")
    image.save(quality=91)


def pack(name, size, paths, roughness_floor):
    count = size * size
    packed = array("f", [1.0]) * (count * 4)
    channel = array("f", [0]) * (count * 4)
    for index, path in enumerate(paths):
        if not path:
            continue
        image = load(path, size)
        image.pixels.foreach_get(channel)
        values = channel[0::4]
        if index == 1:
            values = array("f", [roughness_floor + value * (1 - roughness_floor) for value in values])
        packed[index::4] = values
        bpy.data.images.remove(image)
    image = bpy.data.images.new(name, width=size, height=size, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(packed)
    save(image, name)
    bpy.data.images.remove(image)


def ambient(name, prefix, color_size, roughness_floor, ao=False, metal=False):
    base = prefix + "_2K-JPG_"
    if not metal:
        save(load(base + "Color.jpg", color_size, True), name + "-color")
    save(load(base + "NormalGL.jpg", 1024 if not metal else 512), name + "-normal")
    pack(name + "-arm", 512, [
        base + "AmbientOcclusion.jpg" if ao else None,
        base + "Roughness.jpg",
        base + "Metalness.jpg" if metal else None,
    ], roughness_floor)


ambient("marble", "Marble012", 1536, 0.36)
ambient("travertine", "Travertine001", 1024, 0.52, ao=True)
ambient("bronze", "Metal012", 512, 0.27, metal=True)
walnut = "textures/natural_walnut_veneer_"
save(load(walnut + "diff_2k.jpg", 1024, True), "walnut-color")
save(load(walnut + "nor_gl_2k.exr", 1024), "walnut-normal")
pack("walnut-arm", 512, [walnut + "ao_2k.jpg", walnut + "rough_2k.exr", None], 0.31)
