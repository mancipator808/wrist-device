# Prism Gauntlets

A WebXR page for Quest 3: original neon power gauntlets in passthrough, worked with hand tracking. Everything is modelled in code.

Close your fist, then open your hand. Weapons: ricochet shield, bolts, mirror beam, shockwave, light line. Touch the gem on a forearm with the other hand to open its weapon wheel. Shots bounce off the room saved by Space Setup, or off an invisible dome if there is none.

Run: `python3 -m http.server 8000`. Test: `node --test test/*.test.mjs`. three.js 0.187.0 is included under `vendor/` (MIT).
