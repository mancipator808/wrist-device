# Wrist device for Quest 3

A WebXR page that puts a wrist device on your arm in Quest passthrough and lets your other hand work it. It ships with the Petalwork Cuff, an original stand-in, and numbered placeholder icons.

## Controls
- Press the face: the cover opens and the dial rises.
- Hold the dial between finger and thumb and turn: changes slot, ten in all. Or pinch beside the wrist and slide sideways.
- Press the dial down: activates for 12 seconds. Press again to finish early.
- Adjust the fit: pinch the device with your other hand and move it. The position is remembered.

## Your model and icons
Choose them on the page (they stay in that browser), or ship them with the site through `config.json`:

    "model": "models/device.glb",
    "parts": { "cover": ["NodeName"], "dial": ["NodeName"], "core": ["NodeName"] },
    "icons": ["icons/01-first.png", "icons/02-second.png"]

Models can be .glb, .gltf with embedded files, .fbx, .obj or .stl. Separate named parts are needed for the cover and dial to move. Icon names come from the file names, in number order.

## Run and test
    python3 -m http.server 8000
    node --test test/*.test.mjs

Passthrough needs HTTPS, which GitHub Pages provides. three.js 0.187.0 is included under `vendor/` (MIT).
