# The Last Frequency

Some signals were never meant to be heard.

## Play on Windows

Double-click **Play.cmd** in the project root. It prefers the standalone copy, starts a local server if only a regular build is present, and opens the online game for a fresh source download. To build the standalone copy with Node.js 22.12 or newer, run `npm ci` and `npm run portable` from the project root. Then you can open **The-Last-Frequency-realistic.html** or **game/index.html** offline. Use desktop Chrome or another WebGL 2 browser. Saves are separate for each browser profile and address. To continue a localhost save, run `npm start` and play at [127.0.0.1 on port 4173](http://127.0.0.1:4173/).

The game includes close-up jump scares, flickering lights, lightning, pursuit and sudden sounds. Start at a comfortable volume.

The expanded edition doubles the width and length of the existing areas. Only one enemy hunts at a time until Hollow Acre stages 8–10, when all four hunt together. In the ground-floor hospital, Vale takes over from Iris after the radio puzzle. The gold marker still guides you to the next assignment or lift.

Move with WASD and look with the mouse or arrows. Click the game to regain mouse capture. Hold left Shift to sprint. Press C to crouch, E to interact or hide, F for the flashlight, B for a fresh battery, H for first aid and Q to throw a noise lure. Tab opens notes and the map legend. Space skips scenes. P or Escape pauses. Use the arrow keys to fine-tune the FM dial.

In Infinity Mode, press **Tab** to see the coast, zoom in on roads or click to set a beacon. Cross the tidal flats on foot or in a vehicle. If a pink dot appears and you hear knocking, look away from the Watcher or press **Q**.

The map points north. Gold diamonds mark the current objective, green diamonds mark hiding places, red marks the doctor, blue marks Iris and violet marks the other spirits. Dots on the edge show direction. Crouch with the light off to reduce detection. Hide to break pursuit. The doctor can open doors. Iris drains your light and shades can hurt you.

| Chapter | Stages | Route |
| --- | --- | --- |
| 1 · Halden Institute | 1–10 | Intake, records, ward, reception and theatre on F1. Imaging on F2. Archives on F3. Flooded plant and neural lab on F4. Follow the spillway after tuning the array. |
| 2 · Blackpine Forest | 1–10 | Follow the ranger’s trail, repair the receiver, silence the bell and cross the cemetery gate. |
| 3 · Hollow Acre | 1–10 | Recover the names of the dead and decide the fate of the recording. |

Autosave follows objectives and floor changes. The pause menu can replace that checkpoint manually. Saves and unlocked chapters are local to this browser profile and address. New game or replay replaces the current checkpoint and retains chapter unlocks. Reloading resets enemy positions. Both endings can be tried from the final checkpoint.

## Development

From the project root run `npm ci` and `npm run dev`. Rebuild with `npm run build`. The existing game assets are ready for use. The optional conversion script reads the original models in their supplied Downloads folders.

- `npm test` runs the Chrome campaign test against the latest build. It advances a fixed simulation clock, steers movement with scripted inputs, uses the in-game collision grid and checks the UI. It exercises both endings. No campaign stage is skipped.
- `node game/tests/live.mjs` tests live mouse lock, walking, pause, saving and a short frame sample at each graphics stage. This sample covers the approach, not the entire campaign.
- `node game/tests/shots.mjs` renders fixed camera views and a 0–9 graphics comparison. These bookmarks set camera positions directly. The campaign screenshots come from the separate progression test.
- The number keys change graphics stages. Performance mode disables planar reflections and flashlight shadows. The renderer uses a half-float buffer, instanced geometry, procedural PBR surfaces, shadow maps, depth-based occlusion, planar reflection, threshold bloom, ray-sampled torch mist, rain and ACES-style grading. These are real-time approximations.

## Credits and scope

The public build uses original procedural figures. The local build can use privately supplied character files when present. Keep those files and any build containing them private unless redistribution rights have been confirmed. See the licenses folder for third-party notices.

This is a compact first-person game. Stages are linked assignments within shared areas. Floors are separate spaces connected by lift transitions. Movement uses planar collision and sliding, and the enemies use scripted or procedural animation. Some surfaces and ghost interactions can intersect. Spatial audio uses Web Audio synthesis, including abstract cries and whispers. Recorded Windows speech synthesis supplies the narration, Iris and Vale with different pitches and filtering. Subtitles accompany the story scenes. Three procedural Web Audio themes adapt to pursuit and duck behind voices. Music and voice levels are adjustable in Settings. The previously generated Sound track is not included. Cutscenes run in the game. Google Flow prompts are saved in CINEMATICS.md.
