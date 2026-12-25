# Dewline

A WebXR page for Quest 3 that puts an original silk launcher on your wrists in passthrough. The model is built in code (`js/launcher.js`).

- Fire: curl the middle and ring fingers, index and pinky out. Open the hand to let go.
- Lines stick to walls and furniture (needs Space Setup in the Quest settings), the floor, or lanterns.
- Hold on to a lantern and pull back to yank it.
- Adjust the fit: pinch a launcher with the other hand and move it.

Run: `python3 -m http.server 8000`. Test: `node --test test/*.test.mjs`. Passthrough needs HTTPS. three.js 0.187.0 is included under `vendor/` (MIT).
