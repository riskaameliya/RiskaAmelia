"""Build an editable Blender scene and optional reference views from the web GLB."""
import argparse
import math
import json
from pathlib import Path
import sys

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent.parent


def world(xyz):
    x, y, z = xyz
    return Vector((x, -z, y))


def look_at(obj, target):
    obj.rotation_euler = (world(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def make_camera(name, where, target, fov, reference):
    data = bpy.data.cameras.new(name)
    data.sensor_fit = "VERTICAL"
    data.lens = data.sensor_height / (2 * math.tan(math.radians(fov / 2)))
    camera = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(camera)
    camera.location = world(where)
    look_at(camera, target)
    camera.data.show_background_images = True
    background = camera.data.background_images.new()
    background.image = bpy.data.images.load(str(ROOT / "public" / "revamp" / reference))
    background.alpha = 0.65
    background.display_depth = "FRONT"
    camera.data.show_background_images = False
    return camera


def area(name, where, target, color, watts, size):
    light = bpy.data.lights.new(name, "AREA")
    light.energy = watts
    light.color = color
    light.shape = "DISK"
    light.size = size
    obj = bpy.data.objects.new(name, light)
    obj.location = world(where)
    look_at(obj, target)
    bpy.context.collection.objects.link(obj)


def project_artwork():
    frames = [
        ("cms-opendata.png", 0, 2.35, 2.7, 1.68),
        ("simdiklat.png", -2.75, 2.65, 1.75, 1.25),
        ("simfoni.png", 2.75, 2.65, 1.75, 1.25),
        ("musrenbangkom.png", -2.75, 1.22, 1.55, 0.92),
        ("pringwulung.jpeg", 2.75, 1.22, 1.55, 0.92),
    ]
    for filename, x, y, slot_width, slot_height in frames:
        image = bpy.data.images.load(str(ROOT / "public" / "images" / filename))
        ratio = image.size[0] / image.size[1]
        width = min(slot_width - 0.08, (slot_height - 0.08) * ratio)
        height = width / ratio
        points = [
            world((x + px * width / 2, y + py * height / 2, -18.86))
            for px, py in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        ]
        mesh = bpy.data.meshes.new(filename)
        mesh.from_pydata(points, [], [(0, 1, 2, 3)])
        mesh.update()
        uv = mesh.uv_layers.new(name="Artwork UV")
        for index, coord in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            uv.data[index].uv = coord
        material = bpy.data.materials.new(name=f"Project · {Path(filename).stem}")
        material.use_nodes = True
        shader = material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Roughness"].default_value = 0.85
        tex = material.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = image
        material.node_tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
        mesh.materials.append(material)
        obj = bpy.data.objects.new(material.name, mesh)
        bpy.context.collection.objects.link(obj)


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=ROOT / "studio/painted-studio.blend")
    parser.add_argument("--preview-dir", type=Path)
    parser.add_argument("--view", choices=("entrance", "hall", "studio", "gallery", "desk", "window", "pond"), action="append")
    options = parser.parse_args(args)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / "public/revamp/painted-studio.glb"))
    scene = bpy.context.scene
    scene.name = "Riska Amelia · Painted Studio"
    scene.world = bpy.data.worlds.new("Warm garden daylight")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs["Color"].default_value = (0.61, 0.7, 0.82, 1)
    scene.world.node_tree.nodes.get("Background").inputs["Strength"].default_value = 0.65

    for obj in scene.objects:
        if obj.type != "MESH":
            continue
        if obj.name.startswith(("Writing desktop", "Door leaf", "Easel canvas ledge", "Gallery frame", "Stone windowsill", "Hall console top")):
            bevel = obj.modifiers.new("Soft worn edges", "BEVEL")
            bevel.width = 0.025
            bevel.segments = 3
            obj.modifiers.new("Weighted surface normals", "WEIGHTED_NORMAL")

    # The bright window supplies directional daylight and a softer warm fill behind it.
    area("Sunlight on the cottage", [-3.8, 7, 7], [0, 1.1, 0], (1, 0.91, 0.78), 1250, 8)
    area("Window daylight", [-5.7, 2.6, -14.7], [-2.7, 1.3, -14.8], (1, 0.89, 0.74), 480, 1.9)
    area("Warm studio fill", [1.6, 3.9, -13.9], [0, 0.5, -18], (1, 0.91, 0.78), 550, 5)
    area("Desk and book bounce", [-2, 2.3, -13], [-3.8, 1.1, -14.6], (0.9, 0.84, 0.69), 120, 2.4)
    area("Hall sunlight", [0.6, 3.15, -5.6], [-0.6, 0.7, -7.9], (1, 0.88, 0.73), 115, 1.55)

    walkthrough = json.loads((ROOT / "public/revamp/studio-walkthrough.json").read_text())
    path = {waypoint["progress"]: waypoint for waypoint in walkthrough["waypoints"]}

    def path_camera(name, progress, reference):
        waypoint = path[progress]
        return make_camera(name, waypoint["position"], waypoint["target"],
                           waypoint.get("fov", walkthrough["fov"]), reference)

    views = {
        "entrance": path_camera("01 · Cottage entrance", walkthrough["stops"]["entrance"], "house.webp"),
        "hall": make_camera("02 · Arched hall", [0, 1.62, -2.5], [0, 1.63, -11], 56, "hall.webp"),
        "studio": make_camera("03 · Painting room overview", [0.02, 1.73, -9.02], [0.1, 2.12, -18.1], 66, "studio.webp"),
        "gallery": make_camera("03 · Project wall", [0, 1.66, -13.6], [0, 2.15, -19.1], 56, "gallery.webp"),
        "desk": path_camera("04 · Writing desk", walkthrough["stops"]["desk"], "book.webp"),
        "window": path_camera("05 · Open casement", 0.9, "open-window.webp"),
        "pond": path_camera("06 · Water-lily pond", 1, "landscape.webp"),
    }
    swing = walkthrough["windowOpening"]["angle"]
    for name, angle in (("WindowHingeLeft", -swing), ("WindowHingeRight", swing)):
        hinge = bpy.data.objects[name]
        hinge.rotation_mode = "XYZ"
        hinge.rotation_euler.z = angle
    project_artwork()
    scene.camera = views["desk"]
    scene.view_settings.view_transform = "AgX"
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 18
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 6
    scene.render.film_transparent = False
    scene.render.filepath = "//preview.png"
    for screen in bpy.data.screens:
        for region in screen.areas:
            if region.type == "VIEW_3D":
                viewport = region.spaces.active
                viewport.region_3d.view_perspective = "CAMERA"
                viewport.shading.color_type = "TEXTURE"

    options.output.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(options.output.resolve()), compress=True)
    if options.preview_dir:
        options.preview_dir.mkdir(parents=True, exist_ok=True)
        for name in options.view or ("entrance", "hall", "desk", "window", "pond"):
            scene.camera = views[name]
            bpy.data.objects["CottageBackdrop"].hide_render = name in ("window", "pond")
            bpy.data.objects["PondBackdrop"].hide_render = name == "entrance"
            scene.render.filepath = str((options.preview_dir / f"blender-{name}.png").resolve())
            bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
