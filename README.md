# Little Flight

[Play Little Flight](https://phelineg.github.io/little-flight/)

![Concorde over the town and railway, looking towards the strait](preview.jpg)

## Pick an airport

Tap an airport picture, then tap a plane to start there. Pick a plane straight away to start at Sky Harbour.

- **Sky Harbour** has the original seaside city, railway, red suspension bridge and castle.
- **Volcano Bay** has a smoking crater, glowing lava, palms, resorts, overwater bungalows and sailboats.
- **Snow Peaks** has a snowy runway, chalets, pine forests and two working cable car lines.

Fly straight ahead to travel from Sky Harbour to Volcano Bay, then Snow Peaks and back to Sky Harbour. The three runways are 10 km apart. Watch for the airport picture floating ahead. When the same picture appears beside **Land**, tap it for a guided landing there. **Start again** puts your plane on that runway. The plane climbs over mountains automatically and eases back down to cruising height.

## Choose your plane

Tap a picture to put that plane on the runway. The P-51 Mustang turns quickly and has a spinning propeller. The eight-engine B-52 Stratofortress makes wide turns. The SR-71 Blackbird is the fastest plane in the game. Concorde is the original supersonic airliner.

Use **Pause → Choose plane** to start a new flight with another aircraft, or tap **Choose plane** after landing. All four planes share the same controls.

![The Little Flight aircraft chooser](hangar.jpg)

## First flight

Slide the yellow lever up and leave it there. The plane takes off and raises its wheels automatically. When the **Land** button appears, move the round stick to turn, climb or descend. Let go to level off. Even the lowest speed keeps the plane flying.

Tap the wheel button between the instruments to lower or raise the landing gear. Three green lights mean gear down. Tap **Land** to approach the nearest airport. The view fades into a short final approach. The plane lowers its wheels, touches down and stops. Tap **Start again** for another flight.

The camera button changes the view. The other two buttons turn sound on or off and pause the game. With a keyboard, use W and S for speed, arrows to steer, C for camera, G for gear, L for landing and Escape to pause.

## What can you spot?

Watch the parallel runway on your right. Blue and orange passenger jets touch down, roll along the runway and lift off again. Look for yellow rescue helicopters above the terminals and along the coast, flocks of gulls, and white trails behind the jets crossing the islands. You can fly freely without having to dodge them.

![A passenger jet passing the volcano, with gulls and a helicopter below](traffic.jpg)

Fly straight ahead after takeoff. Look for the railway beyond the runway, the red bridge, a lighthouse and the Ferris wheel by the beach. Fly south from Sky Harbour to find the castle. Turn towards the mountains to see the smaller fishing villages, wooded slopes and sailboats.

The islands repeat so a young pilot can keep exploring without coming to an edge. Pause stops the train, traffic and other moving scenery along with the plane.

## iPad

Open [the game](https://phelineg.github.io/little-flight/) in Safari. Choose **Share → Add to Home Screen** and enable **Open as Web App** when available. Start once from that icon while online and let the runway load. The app caches the game on the device for offline play. If the device clears its website data, reconnect to download it again.

## Development

GitHub Pages serves the docs directory on main. The release includes the renderer, aircraft and artwork. It needs WebGL 2 and a web server. For local play, run the following command and open [the preview](http://127.0.0.1:4197/).

~~~sh
python -m http.server 4197 --bind 127.0.0.1 --directory docs
~~~

Concorde is the first aircraft. Its proportions draw on [British Airways’ specifications](https://www.britishairways.com/content/en/gb/information/about-ba/history-and-heritage/celebrating-concorde). The other models use published dimensions for the [P-51D](https://www.nationalmuseum.af.mil/Visit/Museum-Exhibits/Fact-Sheets/Display/Article/196263/north-american-p-51d-mustang/), [B-52H](https://www.af.mil/About-Us/Fact-Sheets/Display/Article/104465/b-52-stratofortress/dom/prime/src/b-52h-stratofortress/) and [SR-71](https://www.nasa.gov/image-article/sr-71-takeoff-with-afterburner/). The original exteriors, paint schemes, animated gear and assisted flying behaviour were built for play. Flight speeds and manoeuvres are simplified.

- The Blender source and generator are in aircraft. Running `blender -b --factory-startup --python-exit-code 1 -P aircraft/concorde.py` regenerates both the editable model and browser export. Save any manual model edits separately first.
- Run `blender -b --factory-startup --python-exit-code 1 -P aircraft/fleet.py` to regenerate the Mustang, B-52 and Blackbird Blender and GLB files. Add `-- mustang`, `-- b52` or `-- blackbird` to regenerate a single aircraft. Use the same command with aircraft/portraits.py to render menu pictures from the saved Blender files.
- Run `blender -b --factory-startup --python-exit-code 1 -P aircraft/traffic.py` to regenerate the two background aircraft. Their flight paths, rotating blades, landing gear, contrails and birds are in docs/sky.js.
- The chooser reads docs/fleet.js. The first aircraft also supplies the parked planes at the airport. Keep each picture named after its aircraft ID with a .webp extension. Add new assets to docs/worker.js and change its cache version for each release.
- The airport, terrain, water and sky are generated in docs/world.js. Towns, beaches and moving scenery are in docs/islands.js. The three-airport loop is defined in docs/routes.js. The new mountain meshes are in docs/relief.js and the two resort regions are in docs/resorts.js. The four cloud textures are baked from procedural volumes with `node aircraft/clouds.cjs` and sharp 0.35.6.
- The Frecciarossa and Arlanda Express are adapted from the Blender models in [Little Rails](https://github.com/phelineg/little-rails). Run `node aircraft/rail-export.cjs path/to/little-rails/work/models.js` to rebuild docs/rail.bin. The exporter only reads the selected vehicles and leaves the original game untouched. Use `node tests/rail.mjs` to check the train movements over a full circuit.
- To rebuild the bundled renderer, install three@0.180.0 and esbuild@0.25.12 and run `npx esbuild aircraft/engine.js --bundle --format=esm --minify --outfile=docs/engine.js`. Three.js and Nunito licences are in docs.
- For tests install playwright-core 1.66.0 and Chrome. With the local server running, run `node tests/concorde.cjs`. With Playwright WebKit installed, add `--webkit`. Run `node tests/fleet.cjs` to fly each aircraft through landing while offline. Run `node tests/destinations.cjs` to check touch selection and fly the full circuit offline. Run `node tests/sky.cjs` to sample routes against the terrain and check offline traffic, takeoff and pause. Screenshots go to .qa.
