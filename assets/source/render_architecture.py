"""Render the geometry exported by scripts/export-architecture.mjs."""

from array import array
import json
from math import cos, pi, sin
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
from smooth_floor import smooth


root = Path(__file__).resolve().parents[2]
directory = root / ".preview" / "lighting"
finishes = root / "public" / "assets" / "finishes"
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
view = args[0] if args else "atrium"
width = int(args[1]) if len(args) > 1 else 1280
samples = int(args[2]) if len(args) > 2 else 14
output_name = args[3] if len(args) > 3 else view

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(directory / "walking-interior.glb"))
scene = bpy.context.scene
for obj in list(scene.objects):
    if obj.type == "LIGHT":
        bpy.data.objects.remove(obj, do_unlink=True)


def point_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def studio_light(name, position, target, power, size, color=(1, 1, 1)):
    bulb = bpy.data.lights.new(name, "AREA")
    bulb.energy = power
    bulb.shape = "DISK"
    bulb.size = size
    bulb.color = color
    obj = bpy.data.objects.new(name, bulb)
    scene.collection.objects.link(obj)
    obj.location = position
    point_at(obj, target)


textures = {}
for mat in bpy.data.materials:
    if not mat.use_nodes:
        continue
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    shader = next((node for node in nodes if node.type == "BSDF_PRINCIPLED"), None)
    if shader is None:
        continue
    finish = mat.get("finish")
    if finish:
        coordinates = nodes.new("ShaderNodeTexCoord")
        scale = nodes.new("ShaderNodeVectorMath")
        scale.operation = "SCALE"
        scale.inputs["Scale"].default_value = mat["texScale"]
        links.new(coordinates.outputs["UV"], scale.inputs[0])

        def texture(kind, color_space):
            path = finishes / f"{finish}-{kind}.jpg"
            if path not in textures:
                image = bpy.data.images.load(str(path))
                image.colorspace_settings.name = color_space
                textures[path] = image
            node = nodes.new("ShaderNodeTexImage")
            node.image = textures[path]
            links.new(scale.outputs["Vector"], node.inputs["Vector"])
            return node

        tint = nodes.new("ShaderNodeMixRGB")
        tint.blend_type = "MULTIPLY"
        tint.inputs[0].default_value = 1
        tint.inputs[2].default_value = shader.inputs["Base Color"].default_value
        if finish == "bronze":
            tint.inputs[1].default_value = (1, 1, 1, 1)
        else:
            links.new(texture("color", "sRGB").outputs["Color"], tint.inputs[1])
        links.new(tint.outputs["Color"], shader.inputs["Base Color"])
        normal = nodes.new("ShaderNodeNormalMap")
        normal.inputs["Strength"].default_value = mat["normalStrength"]
        links.new(texture("normal", "Non-Color").outputs["Color"], normal.inputs["Color"])
        links.new(normal.outputs["Normal"], shader.inputs["Normal"])
        arm = nodes.new("ShaderNodeSeparateColor")
        links.new(texture("arm", "Non-Color").outputs["Color"], arm.inputs["Color"])
        roughness = nodes.new("ShaderNodeMath")
        roughness.operation = "MULTIPLY"
        roughness.inputs[1].default_value = mat["roughnessScale"]
        links.new(arm.outputs["Green"], roughness.inputs[0])
        links.new(roughness.outputs[0], shader.inputs["Roughness"])
        if mat["hasMetalness"]:
            metallic = nodes.new("ShaderNodeMath")
            metallic.operation = "MULTIPLY"
            metallic.inputs[1].default_value = shader.inputs["Metallic"].default_value
            links.new(arm.outputs["Blue"], metallic.inputs[0])
            links.new(metallic.outputs[0], shader.inputs["Metallic"])
    if mat.name in {"glass", "railGlass", "roofGlass", "roofGlassTint"}:
        # Architectural thin glazing transmits straight through and picks up
        # crisp local reflections at grazing angles.
        clear = nodes.new("ShaderNodeBsdfTransparent")
        clear.inputs["Color"].default_value = (
            (0.86, 0.94, 0.98, 1) if mat.name == "roofGlassTint" else (0.97, 0.99, 0.98, 1)
        )
        reflection = nodes.new("ShaderNodeBsdfGlossy")
        reflection.inputs["Roughness"].default_value = 0.045
        fresnel = nodes.new("ShaderNodeFresnel")
        fresnel.inputs["IOR"].default_value = 1.44
        mix = nodes.new("ShaderNodeMixShader")
        output = next(node for node in nodes if node.type == "OUTPUT_MATERIAL")
        links.new(fresnel.outputs[0], mix.inputs[0])
        links.new(clear.outputs[0], mix.inputs[1])
        links.new(reflection.outputs[0], mix.inputs[2])
        links.new(mix.outputs[0], output.inputs["Surface"])


world = bpy.data.worlds.new("Daylight")
world.use_nodes = True
scene.world = world
background = world.node_tree.nodes.get("Background")
background.inputs["Color"].default_value = (0.67, 0.79, 0.96, 1)
background.inputs["Strength"].default_value = 0.65

studio_light("Skylight bounce", (-2, -3, 34), (5, 6, 0), 38000, 29, (0.85, 0.92, 1.0))
studio_light("Daylight across atrium", (-15, -11, 30), (16, 9, 5), 22000, 18, (1.0, 0.91, 0.8))
if view in {"cabin", "controls"}:
    studio_light("Cabin ceiling light", (-0.1, -24.25, 2.57), (0, -23.9, 0.2), 46, 1.65, (1.0, 0.87, 0.72))
for floor in range(5):
    height = floor * 6.4
    for x, y in [(-24, -27), (25, -28), (24, 28), (-25, 28)]:
        studio_light("Concealed corridor wash", (x, y, height + 5.12), (x * .92, y * .92, height), 1900, 8,
                     (1.0, 0.83, 0.68))
    for bay in range(16):
        angle = (bay + 0.5) * 2 * pi / 16
        x, y = 49 * sin(angle), -49 * cos(angle)
        studio_light("Shop soffit wash", (x, y, height + 5.3), (x, y, height), 1650, 5.5, (1.0, 0.91, 0.76))

views = {
    "atrium": ((-17, -30, 14.5), (10, 21, 19.4), 20),
    "entrance": ((-17, -30, 14.5), (10, 21, 19.4), 20),
    "corridor": ((-18, -32, 14.5), (20, -36, 15.7), 23),
    "skylight": ((-3, -17, 1.7), (3, 4, 31.5), 19),
    "detail": ((-10.2, -38, 14.5), (-14, -42, 15.9), 32),
    "circulation": ((-9, -34, 1.7), (6, -19, 9), 22),
    "cabin": ((0.3, -25.1, 1.7), (0, -22.65, 1.47), 18),
    "controls": ((-0.65, -23.1, 1.7), (0.92, -25.32, 1.46), 20),
    "public": ((10, -29.2, 14.5), (13.7, -33, 13.85), 24),
    "probe": ((-11, -32, 15.4), (-11, -20, 15.4), 20),
    "bake": ((-12, -30, 14.5), (12, 29, 19), 21),
}
camera_position, target, lens = views[view]
camera_asset = bpy.data.cameras.new("Eye-level architectural camera")
camera_asset.lens = lens
camera = bpy.data.objects.new("Eye-level architectural camera", camera_asset)
scene.collection.objects.link(camera)
scene.camera = camera
camera.location = camera_position
point_at(camera, target)

scene.render.engine = "CYCLES"
scene.cycles.samples = samples
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 5
scene.cycles.transparent_max_bounces = 8
scene.cycles.glossy_bounces = 3
scene.cycles.transmission_bounces = 4
scene.cycles.diffuse_bounces = 3
scene.render.resolution_x = width
scene.render.resolution_y = round(width * 0.625)
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.exposure = 0.7
scene.render.filepath = str(directory / f"{output_name}.png")

if view == "public":
    wayfinding = json.loads((directory / "wayfinding.json").read_text(encoding="utf-8"))
    ink = bpy.data.materials.new("Ivory sign lettering")
    ink.diffuse_color = (.79, .68, .55, 1)

    def lettering(body, angle, anchor, x, y, size, center=False):
        right = Vector((-cos(angle), -sin(angle), 0))
        up = Vector((0, 0, 1))
        face = right.cross(up)
        curve = bpy.data.curves.new(body, "FONT")
        curve.body = body
        curve.size = size
        curve.align_x = "CENTER" if center else "LEFT"
        curve.materials.append(ink)
        item = bpy.data.objects.new(body, curve)
        item.location = Vector(anchor) + right * x + up * y
        item.rotation_euler = Matrix((right, up, face)).transposed().to_euler()
        scene.collection.objects.link(item)

    floor = wayfinding["floors"][2]
    for store in floor["stores"]:
        angle = store["inwardYaw"] - pi
        anchor = (42.83 * sin(angle), -42.83 * cos(angle), floor["elevation"] + 4.58)
        lettering(store["label"], angle, anchor, 0, -.06, .21, center=True)
    for spot in wayfinding["publicPlacements"]:
        if spot["floor"] != floor["number"]:
            continue
        angle = spot["angle"]
        anchor = (spot["x"] - 1.88 * cos(angle) - .025 * sin(angle),
                  -spot["z"] - 1.88 * sin(angle) + .025 * cos(angle),
                  spot["elevation"] + 1.49)
        lettering(f'{floor["number"]}-QAVAT', angle, anchor, -.27, .328, .072)
        lettering("DO‘KONLAR", angle, anchor, -.27, .211, .045)
        for index, store in enumerate(floor["stores"]):
            lettering(store["id"], angle, anchor, -.27 + .141 * (index % 4),
                      .11 - .09 * (index // 4), .048)
        lettering("Liftlar va eskalatorlar", angle, anchor, -.27, -.32, .039)


def bake_floors():
    # Mirror floor-light.js: three 256px columns, two rows, four guard pixels.
    side = 256
    inset = 4 / side
    image = bpy.data.images.new("Floor irradiance", side * 3, side * 2, alpha=False, float_buffer=True)
    material = bpy.data.materials.new("Diffuse bake receiver")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    nodes.get("Principled BSDF").inputs["Base Color"].default_value = (0.65, 0.65, 0.65, 1)
    target_image = nodes.new("ShaderNodeTexImage")
    target_image.image = image
    nodes.active = target_image
    def movable(obj):
        while obj:
            if obj.name.startswith(("Moving cabin", "Moving escalator steps", "Sliding lift doors")):
                return True
            obj = obj.parent
        return False

    for obj in list(scene.objects):
        if obj.type != "MESH":
            continue
        if movable(obj):
            obj.hide_render = True
        elif obj.name.startswith("Floor ") and any(
            mat and mat.name in {"pavement", "floorBorder", "threshold"} for mat in obj.data.materials
        ):
            bpy.data.objects.remove(obj, do_unlink=True)
    bpy.ops.object.select_all(action="DESELECT")
    for floor in range(5):
        elevation = floor * 6.4 + 0.012
        count = 192
        vertices = [(r * cos(2 * pi * i / count), r * sin(2 * pi * i / count), elevation)
                    for r in ((75, 27) if floor else (75,)) for i in range(count)]
        if floor:
            faces = [(i, (i + 1) % count, (i + 1) % count + count, i + count) for i in range(count)]
        else:
            vertices.append((0, 0, elevation))
            faces = [(i, (i + 1) % count, count) for i in range(count)]
        mesh = bpy.data.meshes.new(f"Bake {floor + 1}")
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        uv = mesh.uv_layers.new(name="Bake atlas")
        for loop in mesh.loops:
            x, y, _ = vertices[loop.vertex_index]
            uv.data[loop.index].uv = ((floor % 3 + inset + (x / 150 + 0.5) * (1 - 2 * inset)) / 3,
                                     (floor // 3 + inset + (0.5 - y / 150) * (1 - 2 * inset)) / 2)
        obj = bpy.data.objects.new(mesh.name, mesh)
        scene.collection.objects.link(obj)
        mesh.materials.append(material)
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
    scene.cycles.use_denoising = False
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=4)
    pixels = array("f", [0]) * len(image.pixels)
    image.pixels.foreach_get(pixels)
    levels = sorted(pixels[i + 1] for i in range(0, len(pixels), 4) if pixels[i + 1] > 0.01)
    if not levels:
        raise RuntimeError("Empty Cycles diffuse bake")
    median, high = levels[len(levels) // 2], levels[int(len(levels) * .95)]
    print(f"FLOOR BAKE median={median:.4f} p95={high:.4f} lit_texels={len(levels)}")

    def srgb(linear):
        linear = min(1, max(0, linear * 0.54 / high))
        return 12.92 * linear if linear <= 0.0031308 else 1.055 * linear ** (1 / 2.4) - 0.055

    for index in range(0, len(pixels), 4):
        pixels[index:index + 4] = array("f", [srgb(pixels[index + k]) for k in range(3)] + [1])
    atlas = bpy.data.images.new("Web floor irradiance", *image.size, alpha=False)
    atlas.pixels.foreach_set(smooth(pixels, *image.size))
    atlas.file_format = "JPEG"
    atlas.filepath_raw = str(finishes / "floor-irradiance.jpg")
    atlas.save(quality=93)


if view == "bake":
    bake_floors()
elif view == "probe":
    camera_asset.type = "PANO"
    camera_asset.panorama_type = "EQUIRECTANGULAR"
    camera.rotation_euler = (pi / 2, 0, 0)
    scene.render.resolution_y = width // 2
    scene.render.image_settings.file_format = "HDR"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0
    scene.render.filepath = str(finishes / "atrium-probe.hdr")
    bpy.ops.render.render(write_still=True)
else:
    if view == "entrance":
        scene.render.image_settings.file_format = "JPEG"
        scene.render.image_settings.quality = 86
        scene.render.filepath = str(directory / "entrance.jpg")
    bpy.ops.render.render(write_still=True)
