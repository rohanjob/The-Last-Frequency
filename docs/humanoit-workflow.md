# Humanoit character workflow

Humanoit is installed locally under the ignored `.tools/humanoit` checkout. Its character creation skills are also installed in Codex. Its private character package is installed under `.tools/HumanoitAssets` after the user accepted the Unreal Engine publisher terms. The editor and its characters are separate from the game build.

Double-click [Open Humanoit.cmd](../Open%20Humanoit.cmd) from the project root. It starts Humanoit's lighter Petite development preview, or opens an existing local server. Open [the local editor preview](http://127.0.0.1:5848/editor.html) after it says ready. Keep its server running while editing. The full static editor build exceeded Node's default memory limit on this machine, so the launcher uses the development preview.

The preview loads its body model and supports editing, but **Save As cannot write to the Projects folder** through this development server. Use **Project menu → Download project**, then store the downloaded `.humanoit` file privately. An Iris draft was saved at `.tools/HumanoitAssets/Projects/Iris-Bell-concept.humanoit` on this PC. To continue it, use **Project menu → Import file**. The GLB export reached expression fitting at 49/51, then stopped responding; no GLB was produced.

## Characters for The Last Frequency

| Character | Shape and clothing | Motion and material checks |
| --- | --- | --- |
| Iris, the girl ghost | First draft: approximately 155 cm, adult age 20, long dark Cascade hair and a pale `#ece3d8` slip dress. Refine the face and clothing against the user's supplied character. | Test idle, approach and close-up scare. Keep skin and gown separate so cold lighting does not make them identical. |
| Doctor Vale | Tall frame, aged face, weathered clinical clothing and readable hands. Preserve the user's supplied doctor as the reference. | Test patrol and chase at game scale, plus the face in the scare camera. Keep the coat readable against dark hospital walls. |
| Survivors | Ordinary clothing with distinguishable outlines and subdued colors. | Check walking beside the player, at night, under the flashlight and on the radar. |

Use Humanoit's fitting, body, face, hair and clothing guides for these characters. The Tripo guide can help assess ambiguous shape from an authorized mesh. A generated scan needs review against the source model before fitting.

## Export check

1. Save the editable `.humanoit` project outside Git.
2. Export **Game-ready GLB** with embedded textures and a tested rig. A VRM export carries author-only, nonredistributable permissions, so it is unsuitable for the public game.
3. Inspect facial shape, clothing, rig movement and material colors in a GLB viewer. Check the `COLOR_0` vertex colors on hair, brows and lashes.
4. Confirm the character data and export rights before placing a GLB in `game/public` or a release. A local private study can stay outside Git.
5. In Three.js, load with `GLTFLoader`, enable shadows, and use the exported pose and animation clips with `AnimationMixer`. Measure game-scale height and test every scare camera before replacing the current actor.

The existing game uses the user's private character files in the offline build and original built-in characters in the public build. No Humanoit character export has been placed in either build yet.

The public actors currently come from `game/src/figures.ts`; the private offline actors are loaded by `game/src/actors.ts`. A finished Humanoit GLB would need an integration pass in `actors.ts`, including animation, scale, materials, scare camera framing and a public build fallback. Model design and export should be checked before that replacement.

Humanoit's local editor uses an Epic character package. The user accepted the [Unreal Engine publisher terms](https://www.unrealengine.com/eula/unrealengine) for its local setup. This does not establish permission to redistribute a standalone character export. Check the export's source components and intended distribution before using it in a public game.

Sources include [Humanoit](https://github.com/azakhary/humanoit), its [game engine material guide](https://github.com/azakhary/humanoit/blob/main/docs/game-engines.md), and its [local setup guide](https://github.com/azakhary/humanoit/blob/main/docs/local-setup.md).
