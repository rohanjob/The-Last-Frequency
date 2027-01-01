# Humanoit character workflow

Humanoit is installed locally under the ignored `.tools/humanoit` checkout. Its character creation skills are also installed in Codex. The editor and its characters are separate from the game build.

## Characters for The Last Frequency

| Character | Shape and clothing | Motion and material checks |
| --- | --- | --- |
| Iris, the girl ghost | Small silhouette, worn hospital gown, uneven hair and a distinct face. Preserve the user's supplied character as the reference. | Test idle, approach and close-up scare. Keep skin and gown separate so cold lighting does not make them identical. |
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

Humanoit's local editor requires an Epic character package. Its setup requests agreement to the [Unreal Engine publisher terms](https://www.unrealengine.com/eula/unrealengine) before downloading the package. The editor's code and npm dependencies are installed, while that package and local editor session await the user's acceptance.

Sources include [Humanoit](https://github.com/azakhary/humanoit), its [game engine material guide](https://github.com/azakhary/humanoit/blob/main/docs/game-engines.md), and its [local setup guide](https://github.com/azakhary/humanoit/blob/main/docs/local-setup.md).
