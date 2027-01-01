# The Last Frequency

A first-person survival horror game built with Three.js, TypeScript and Web Audio. A radio picks up your sister’s voice inside a hospital that was supposed to have burned down. Track the signal through four hospital floors, a dark forest and a graveyard. What you do with the last recording determines the ending.

![The approach to Halden Institute in the rain](docs/halden.jpg)

**30 stages · 3 chapters · 2 endings · Infinity Mode**

Contains sudden scares, lightning, flickering lights and loud sounds. Start at a comfortable volume.

## Infinity Mode

Choose **Infinity Mode** on the title screen to start or resume a separate, endless journey. The Halden relay sits between Blackpine forest to the north, Ashford to the east, a cemetery to the west and ridges to the south. A second urban district lies southwest beyond the cemetery. Terrain streams in as you move, including beyond 10 km. The distance counter includes walking, cycling and driving.

- At the relay, the red Crimson GT is on your left and the yellow mountain bike is on your right. Look for the second coupe in Ashford and a second bike on Widow Ridge. Cars appear in cyan and bikes in purple on the map.
- Approach a vehicle and press **E**. Use **W/S** to accelerate or reverse, **A/D** to steer, **Space** to brake and **E** to get off once stopped. Parking locations save with the journey. Watch the road for apparitions.
- Head east to St. Agnes Emergency or select **Abandoned hospital** on the map. Open the front door, read the patient register at the west desk, then climb the east stairs to find the tape at the upstairs desk. Both wards are accessible. The isolation block above them is sealed.

- Press **Tab** for the field map. Zoom from the coastline down to street level, then click anywhere to place a gold beacon and resume. The map and north-up radar share the terrain beneath your feet. The radar rings are 20 m apart.
- Walk, cycle or drive across the shallow tidal flats to reach the next landmass. The water never ends your run.
- Iris is blue and the doctor is red. Both can pass through walls. A pink dot and a knock warn you of the Watcher in the woods or a hallway. Look away or use **Q** before it rushes you.
- Walk up to a green signal and press **E** to invite a survivor. Survivors bring first aid, warn you and help you recover. Up to six companions follow your actual footsteps on screen. Additional recruits count toward the party.
- Press **E** at a front door. Take the stairs on the east side from south to north. Search the west desk on each floor for supplies.
- **Q** diverts the ghosts for six seconds. Crouch with the light off to reduce detection. The flashlight slowly recharges when switched off.
- Getting caught can cause a blackout, but your journey continues. Position, party, doors, found supplies and beacon save automatically. Pursuers reposition when you resume.

## Run locally

Use Node.js 22.12 or newer, npm and a desktop browser with WebGL 2. Run these commands from a terminal.

```sh
git clone https://github.com/rohanjob/The-Last-Frequency.git
cd The-Last-Frequency
npm ci
npm run build
npm start
```

Visit [127.0.0.1 on port 4173](http://127.0.0.1:4173/) if a browser does not open. Keep the terminal open and press Ctrl+C to stop.

For offline play, run `npm run portable` and open `The-Last-Frequency-realistic.html`. That file can travel on its own. In the project folder, double-clicking either `game/index.html` or `game/dist/index.html` also launches the portable copy after this build. Run the portable build again after changing the game.

On Windows, **Play.cmd** opens the portable copy first, then tries a local build if the portable file is absent. With a fresh source download and no builds, it opens the [online game](https://the-last-frequency-opal.vercel.app/).

**Saves** stay in the current browser profile at the address where you play. A portable file, the development server and the production server can each have different checkpoints. Use the same address to continue. Starting a new game or replaying a chapter replaces your checkpoint.

## Play

| Chapter | Objective |
| --- | --- |
| Halden Institute | Restore power, use the service lifts and follow the return signal. |
| Blackpine Forest | Find the ranger’s trail and repair the receiver. |
| Hollow Acre | Recover the missing names and choose the fate of the recording. |

Each chapter has ten stages. The next chapter unlocks after the last assignment. One enemy hunts at a time until the last three stages, when all four are active. The game confirms either ending with **You successfully cleared the game!** and **30/30 stages**.

| Input | Action |
| --- | --- |
| WASD · mouse or arrows | Move and look |
| Left Shift · C | Sprint or crouch |
| E | Interact, hide or leave a locker |
| F · B | Toggle flashlight or replace its battery |
| Q · H | Throw a noise lure or use first aid |
| Tab | Review campaign notes or open the Infinity field map |
| Space · P or Esc | Skip a scene or pause |
| Left and right arrows | Adjust the radio in small steps |

Follow the gold diamond. Green markers show hiding places. Red, blue and violet dots mark enemies. If the game runs slowly, choose **Performance** in Settings. See the [player guide](game/README.md) for more detail.

## Project layout

| Path | Purpose |
| --- | --- |
| [game/src/main.ts](game/src/main.ts) | Menus, controls, checkpoints, cutscenes and endings |
| [game/src/game.ts](game/src/game.ts), [chapters.ts](game/src/chapters.ts), [spirits.ts](game/src/spirits.ts) | Collision, pursuit, missions and radar |
| [game/src/world.ts](game/src/world.ts), [render.ts](game/src/render.ts), [flashlight.ts](game/src/flashlight.ts) | Environments, lighting, weather and first-person equipment |
| [game/src/infinity.ts](game/src/infinity.ts), [wilderness.ts](game/src/wilderness.ts), [travellers.ts](game/src/travellers.ts) | Endless exploration, terrain streaming, radar and survivors |
| [game/src/scenery.ts](game/src/scenery.ts), [duff.mjs](game/scripts/duff.mjs) | Instanced environment models and forest floor texture generation |
| [game/src/figures.ts](game/src/figures.ts), [actors.ts](game/src/actors.ts) | Character geometry, animation and optional local model loading |
| [game/src/sound.ts](game/src/sound.ts), [drama.ts](game/src/drama.ts) | Spatial effects, music and dialogue |
| [game/public](game/public) | Runtime textures, artwork and narration |
| [game/scripts](game/scripts) | Asset preparation and standalone bundling |
| [game/tests](game/tests) | Playwright campaign, audio, graphics and input checks |

## Development and tests

### Character editing

[Humanoit setup and character briefs](docs/humanoit-workflow.md) cover the local editor, Iris and Doctor Vale, and the export checks needed before a new model can replace the game's actors. On this PC, double-click [Open Humanoit.cmd](Open%20Humanoit.cmd) to start its local preview.

### Environment assets

The forest uses a high canopy, broken trees, fern clusters, drifting ground fog and a leaf-covered floor. Run `node game/scripts/duff.mjs` from the repository root to regenerate the matching color, normal and roughness maps. Ashford has rooftop vents, boarded windows, derelict vehicles and an illuminated skyline.

Built-in meshes are available for all ten props. To replace one, add a self-contained, static GLB under `game/public` and restart Vite or rebuild. Supported base names are `cedar`, `snag`, `stump`, `fern`, `stone`, `angel`, `wagon`, `hydrant`, `bin` and `chair`. Use Y-up, embedded textures and uncompressed geometry. The loader centers each model on the ground and sizes it by height, except for the wagon which uses its length. Everything in this directory ships with the game. Include only assets cleared for distribution.

### Browser checks

Run `npm run dev` for local development. After editing, run `npm run build` before testing. Browser tests use an installed Google Chrome and isolated browser profiles.

```sh
npm test
node game/tests/infinity.mjs
node game/tests/watch.mjs
node game/tests/road.mjs
node game/tests/audio.mjs
node game/tests/live.mjs
node game/tests/shots.mjs
node game/tests/review.mjs
npm run portable
node game/tests/portable.mjs
```

The campaign test walks through all 30 stages, checks chapter locks, restores checkpoints and exercises both ending choices. Screenshots and reports are generated locally. The development server and build output are intended for a site served at the domain root.

## Visual review

[Compare the hospital approach before and after the lighting pass](docs/comparison.jpg). The review script measures the flashlight and a pursuing figure in four scenes at 960×540 and 540×960. The portrait view tests composition. Gameplay requires a keyboard and mouse.

The visual pass uses ideas 3, 4, 7, 8, 12, 14, 16, 17, 18, 23, 25, 27, 32, 33, 34, 38, 41, 42, 57, 61, 63, 65, 71, 72, 73, 85, 87, 88, 90, 93 and 97 from the supplied Make It Realistic guide. The visibility test adapts its Look.check function. The portable builder uses Vite to handle imports before embedding assets.

## Contributors

- **Saiteja Epuri** — game concept, creative direction and playtesting.
- **OpenAI Codex** — AI-assisted development, including gameplay, rendering, audio integration and automated tests.

## Assets and credits

For future character modeling, see the [Humanoit workflow](docs/humanoit-workflow.md). Its editor and skills are available locally. Character exports require separate asset rights review before they enter a public build.

Five scenery models were generated with [Tripo AI](https://www.tripo3d.ai). The cedar and dead oak use simplified meshes with custom vertex colors and wood surface detail. The wreck, wheelchair and cemetery angel have embedded color textures. See the [model credits](game/licenses/Tripo.txt). The drivable vehicles are built in [vehicles.ts](game/src/vehicles.ts). Run `node game/tests/road.mjs` after building to exercise driving, cycling, save restoration and the hospital mission.

The public game builds its characters from original geometry. Optional private character files, credentials, local exports and dependencies are excluded from Git. The artwork was created with OpenAI image generation. Voices use synthesized speech. The project uses Three.js, fflate, IBM Plex Mono and Oswald. See [third-party notices](game/licenses).
