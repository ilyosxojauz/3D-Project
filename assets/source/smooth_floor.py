"""Low-pass filter the Cycles irradiance atlas without mixing floor cells."""

from array import array
from pathlib import Path

import bpy


def smooth(pixels, width, height):
    weights = (1, 4, 6, 4, 1)
    cell = 256
    for horizontal in (True, False, True, False):
        result = array("f", pixels)
        for row in range(height):
            for col in range(width):
                axis = col if horizontal else row
                low = axis - axis % cell
                high = low + cell - 1
                span = [min(high, max(low, axis + index - 2)) for index in range(5)]
                neighbors = [4 * (row * width + p if horizontal else p * width + col) for p in span]
                offset = 4 * (row * width + col)
                for channel in range(3):
                    result[offset + channel] = sum(pixels[n + channel] * w for n, w in zip(neighbors, weights)) / 16
        pixels = result
    return pixels


if __name__ == "__main__":
    atlas = Path(__file__).resolve().parents[2] / "public" / "assets" / "finishes" / "floor-irradiance.jpg"
    image = bpy.data.images.load(str(atlas))
    image.colorspace_settings.name = "Non-Color"
    encoded = array("f", [0]) * len(image.pixels)
    image.pixels.foreach_get(encoded)
    image.pixels.foreach_set(smooth(encoded, *image.size))
    image.save(quality=93)
