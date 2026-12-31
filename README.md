# The Winning Game

Private pilot. The site is packed in `site.bin` and unpacked when Vercel builds it.

## Sail the storm

Run `npm ci`, then `npm test` to exercise the 16-buoy route across the 12 levels. The game is Buoy to Buoy, an open-sea crossing: `route.js` holds the rules, `scene.js` draws the sea, boat, buoys and rocks, `helm.js` the controls and sound, and `pilot.js` joins them. The usual build runs `storm/install.mjs` after the pilot is unpacked. This keeps card 87 in the same slot, preserves the lighter game for devices lacking WebGL 2, and serves the 3D renderer locally on demand.

For a test without progress writes, use `/?games&storm`. Append `#demo` to watch autoplay. The fullscreen practice view at `/storm/` also accepts `#demo`. Drag, tap and hold, or use the arrow keys to steer. Space pauses. Tap after a collision to restart.

The previous live release added the Reva guide outside Git. The build restores those assets by SHA-256 from that fixed deployment, or from a local `reva/` snapshot if supplied. Retain the December 27 pilot deployment for this purpose. The build stops before release if any file is missing or changed.
