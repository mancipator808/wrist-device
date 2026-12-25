# Bobbinjack

A WebXR page for Quest 3 that puts an original line launcher on your wrists in passthrough. The model is built in code (`js/launcher.js`).

- Fire: curl the middle and ring fingers, index and pinky out. Open the hand to let go.
- Lines stick to walls and furniture (needs Space Setup in the Quest settings), the floor, or lanterns.
- Snag a lantern and pull back until it bursts; quick catches climb a scale. Pull too hard on a wall and the line snaps.
- Room light: normal, dimmed or dark passthrough.
- Adjust the fit: pinch a launcher with the other hand and move it.

Run: `python3 -m http.server 8000`. Test: `node --test test/*.test.mjs`. Passthrough needs HTTPS. three.js 0.187.0 is included under `vendor/` (MIT).
