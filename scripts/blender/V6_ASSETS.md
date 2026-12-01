# City assets, version 6

The supercar, sport sedan, naked sport motorcycle, medical midrise and reconstructed scarlet spider emblem are original procedural Blender geometry. Vehicle styling is unbranded; no official Lamborghini, BMW or KTM model or licensed branding is claimed. All units are metres. Model front is +Z in glTF and feet/wheels rest at Y=0.

Run build_vehicles.py and build_city_landmark.py in Blender 4.5 Python (bpy). Sources include editable .blend files. validate_vehicle_assets.py checks the actual GLB bytes, triangle budgets, embedded resources, CPU import and dimensions. render_vehicles.py and render_landmark_v6.py produce the CPU QA images. Browser GPU rendering and runtime frame rates require separate application checks.

The shipped intro movie encodes 48 retained Blender CPU-rendered v6 frames at24fps. The exact retained frames are in intro-frames; the ffmpeg invocation is in intro-receipt.json. The original generating scene was lost during a workspace reset. build_spider_intro.py and Spider_Intro_Source.blend reconstruct an editable emblem and animation; an exact pixel-identical re-render from that reconstructed scene is not claimed.

These are lightweight authored, stylized game assets with geometry for panel bevels, wheel arches, glazing, lamps and facade reveals. They are not scan-based or film-quality photoreal models.
