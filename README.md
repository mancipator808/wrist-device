# Bobbinjack

A WebXR page for Quest 3 that puts an original line launcher on your wrists in passthrough. Three designs, all built in code: the Bobbinjack (`js/launcher.js`), Loomlight and Tincan Tangler (`js/designs.js`).

- Fire: curl the middle and ring fingers, index and pinky out. Open the hand to let go.
- Lines stick to walls and furniture (needs Space Setup in the Quest settings), the floor, or lanterns.
- Snag a lantern and pull back until it bursts; quick catches climb a scale. Pull too hard on a wall and the line snaps.
- Room light: normal, dimmed or dark passthrough.
- Reload: 8 shots a cartridge. Pinch a spare off the belt at your waist and touch it to the side of the other wrist's launcher. Pinch and pull a loaded cartridge to take it out early.
- Adjust the fit: pinch a launcher with the other hand and move it.

Run: `python3 -m http.server 8000`. Test: `node --test test/*.test.mjs`. Passthrough needs HTTPS. three.js 0.187.0 is included under `vendor/` (MIT).
