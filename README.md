# Little Flight

[Play Little Flight](https://phelineg.github.io/little-flight/)

![Concorde over the town and railway, looking towards the strait](preview.jpg)

## First flight

Slide the yellow lever up and leave it there. The plane takes off and raises its wheels automatically. When the **Land** button appears, move the round stick to turn, climb or descend. Let go to level off. Even the lowest speed keeps the plane flying.

Tap the wheel button between the instruments to lower or raise the landing gear. Three green lights mean gear down. Tap **Land** for a guided return. The view fades into a short final approach. The plane lowers its wheels, touches down and stops. Tap **Start again** for another flight.

The camera button changes the view. The other two buttons turn sound on or off and pause the game. With a keyboard, use W and S for speed, arrows to steer, C for camera, G for gear, L for landing and Escape to pause.

## What can you spot?

Fly straight ahead after takeoff. Look for the railway beyond the runway, the red bridge, a lighthouse and the Ferris wheel by the beach. Keep going past the port to find the castle. Turn towards the mountains to see the smaller fishing villages, wooded slopes and sailboats.

The islands repeat so a young pilot can keep exploring without coming to an edge. Pause stops the train, traffic and other moving scenery along with the plane.

## iPad

Open [the game](https://phelineg.github.io/little-flight/) in Safari. Choose **Share → Add to Home Screen** and enable **Open as Web App** when available. Start once from that icon while online and let the runway load. The app caches the game on the device for offline play. If the device clears its website data, reconnect to download it again.

## Development

GitHub Pages serves the docs directory on main. The release includes the renderer, aircraft and artwork. It needs WebGL 2 and a web server. For local play, run the following command and open [the preview](http://127.0.0.1:4197/).

~~~sh
python -m http.server 4197 --bind 127.0.0.1 --directory docs
~~~

Concorde is the first aircraft. Its proportions draw on [British Airways’ specifications](https://www.britishairways.com/content/en/gb/information/about-ba/history-and-heritage/celebrating-concorde). The exterior, paint scheme, animated gear and assisted flying behaviour were built for play. Flight speeds and manoeuvres are simplified.

- The Blender source and generator are in aircraft. Running `blender -b --factory-startup --python-exit-code 1 -P aircraft/concorde.py` regenerates both the editable model and browser export. Save any manual model edits separately first.
- Add future models and their parameters to docs/fleet.js. The first entry is the active plane. Add each new asset to docs/worker.js and change its cache version for each release.
- The airport, terrain, water and sky are generated in docs/world.js. Towns, beaches and moving scenery are in docs/islands.js. The four cloud textures are baked from procedural volumes with `node aircraft/clouds.cjs` and sharp 0.35.6.
- The Frecciarossa and Arlanda Express are adapted from the Blender models in [Little Rails](https://github.com/phelineg/little-rails). Run `node aircraft/rail-export.cjs path/to/little-rails/work/models.js` to rebuild docs/rail.bin. The exporter only reads the selected vehicles and leaves the original game untouched. Use `node tests/rail.mjs` to check the train movements over a full circuit.
- To rebuild the bundled renderer, install three@0.180.0 and esbuild@0.25.12 and run `npx esbuild aircraft/engine.js --bundle --format=esm --minify --outfile=docs/engine.js`. Three.js and Nunito licences are in docs.
- For tests install playwright-core 1.66.0 and Chrome. With the local server running, run `node tests/concorde.cjs`. With Playwright WebKit installed, add `--webkit`. Screenshots go to .qa.
