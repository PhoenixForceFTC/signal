# Spatial view

An optional panel in Studio's **03 Experience** area that shows where on a controller each rumble motor is, and what it is doing at each moment of a pattern. Open it with **Spatial view**. It is closed by default, and nothing of it loads until it is opened.

It is a **simulation**, and it is labelled as one on screen. The 3D view draws a PS5-style controller (credited below, logo removed), but what it shows is which motor runs and how strongly, not how that controller, or any other, feels.

## What it shows

| In the pattern | In the spatial view |
| --- | --- |
| Motor 1 | The left grip, usually the heavy motor |
| Motor 2 | The right grip, usually the light motor |
| Strength | While playing, the lower half of the grip turns toward signal orange and the controller shakes, both in proportion to strength. When stopped, the grip darkens with the selected step's strength instead, so orange only ever means "playing now". Beside it, an exact percentage and a bar |
| Duration | The grip stays lit and keeps sending ripples for exactly as long as the step |
| Silence | Nothing moves, the grip is plain, and its readout says Off. Ripples from the step before die out within 150 ms |
| Motor character | The heavy motor shakes slower and wider, with slower, thicker ripples; the light motor faster and finer. This is a visual cue for which channel is which, not a measurement |

**Timing.** During playback the view reads the preview engine's playhead, the same `elapsedMs` the timeline's playhead is drawn from, in the same render. So the timeline and the controller always show the same step. When ripples start is counted from the playhead (`ripplesDue` in `spatial/channels.ts`), not from the frame rate. When stopped, the view shows the selected step, so it follows editing too.

Checked in Chromium with software WebGL: at every sample during playback, the timeline's playing step matched the spatial view's step, and the readouts matched the pattern's values for that step. It drew about 60 frames a second while playing. With the PS5 model it drew 120 frames a second while playing on an Apple M5 Mac (the in-app Chromium, hardware WebGL). It has not been checked on school laptops, a range of real GPUs or phones; if it runs slowly, it falls back to 2D by itself.

**Not shown, on purpose.** Real motors take time to spin up and stop, controllers place and tune their motors differently, and the browser's own rumble may not match the Driver Station's. The view does not pretend to model any of that, and says so.

## Using it

- **3D or 2D.** 3D is a PS5-style controller you can turn: drag to rotate, scroll or pinch to zoom, **Reset view** to go back. 2D is a light drawing from above, traced from the 3D model's front view and coloured the same way, showing the same values. The choice is remembered.
- **Falls back to 2D** by itself when the browser has no WebGL, when the 3D view fails to start, or when playback draws below about 20 frames a second for two seconds. A note says why. The editor always comes first.
- **Reduced motion:** nothing shakes or ripples, the camera does not glide, and colour and the exact readouts carry the information.

## How it is built

| File in `studio/src/spatial` | Job |
| --- | --- |
| `channels.ts` | Plain functions: what each motor is doing at a moment, and when ripples are due. Tested in `channels.test.ts` |
| `SpatialView.tsx` | The panel: readouts, 3D or 2D, fallbacks, labels. Small, and loaded with the editor |
| `ControllerScene.tsx` | The 3D scene. Loaded on demand as its own chunk |
| `assets/controller.glb` | The controller model (see below). Downloaded only with the 3D scene |
| `../../scripts/controller-model.ts` | Makes `controller.glb` from the Sketchfab download. Run by hand, not by the build |
| `Controller2D.tsx` | The 2D drawing, also shown while the 3D chunk loads |
| `useLoopingPlayback.ts` | A looping playhead for showing the view outside Studio, without the preview engine |

- **Isolated.** The module reads the played pattern, the playhead and the selected step, and changes nothing. Removing the panel from `App.tsx` removes it entirely.
- **Lazy.** three.js, React Three Fiber and three's glTF loader are only in the `ControllerScene` chunk, about 260 KB gzipped, and the model is another 430 KB (about 290 KB gzipped), meshopt-compressed by `studio/scripts/compress-model.mjs` and unpacked by three's own decoder. Both download the first time someone opens the 3D view; the 2D drawing shows until they have. The editor's own bundle grew by about 8 KB for the panel and the 2D drawing.
- **Rendering on demand.** When stopped, the scene draws only when something changes (turning it, a new step). It draws every frame only while playing.
- **Grip zones.** Each grip's lower half is a zone, weighted per vertex when the model loads (`gripWeights`), and the shell's material mixes it toward that motor's colour on the GPU. Only two colours change per frame. The controller as a whole shakes, each motor adding its own rate and reach.

## The model

"[PS5 Controller](https://skfb.ly/pyYTp)" by Taohid Animation is licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). The credit is shown under the 3D view whenever it is on screen, and is kept in the file's own `asset` metadata.

What was changed from the Sketchfab download (a 44 MB GLB with 4096 px textures):

- Geometry only: textures, UVs, tangents and materials removed. Studio colours it: a paper shell, ink body and buttons, darker sticks.
- The PlayStation logo and the logo-shaped PS button removed, and a plain round button put in its place. The face-button symbols were only in the textures, so they went with them.
- Turned to lie face up with the grips toward the viewer, 2.6 units wide, centred; duplicate vertices welded; positions stored as 16-bit and normals as 8-bit numbers (`KHR_mesh_quantization`, which three's loader reads). 104,240 triangles, 1.2 MB.

`studio/scripts/controller-model.ts` makes the file from the download, with no dependencies. It is not part of the build; run it from `studio/` only to remake the model:

```sh
node --experimental-strip-types scripts/controller-model.ts ~/Downloads/ps5_controller.glb
```

Download the model from Sketchfab as "glTF Binary (.glb)". Add `--list` instead of an output path to print every part by name. The script picks parts by those names, and stops if one is missing. Run on the same download, it reproduces `controller.glb` byte for byte. If the model is ever replaced, keep the three parts (`paper`, `ink`, `detail`) and the orientation, or update `ControllerScene.tsx`.

**For the team to decide:** CC BY covers the modeller's copyright, not Sony's trademarks or the controller's design. Removing the logo and the button symbols makes it a lookalike rather than a branded product shot, but it is still recognisably a DualSense. FTC allows the DualSense, so it is a fair picture of what many drivers hold; whether a public site should show it is a question for whoever publishes SIGNAL.

## Dependencies and licences

| Package | Why | Licence |
| --- | --- | --- |
| `three` | WebGL rendering | MIT |
| `@react-three/fiber` | three.js as React components, sharing Studio's state | MIT |
| `@types/three` (dev) | Types | MIT |
| `assets/controller.glb` | The 3D controller, from "PS5 Controller" by Taohid Animation | CC BY 4.0, credited on screen |

All of these are only used by the spatial view's lazy chunk.

## Reusing it on a landing page

The view does not need Studio's preview engine. A landing page can loop a pattern with its own playhead:

```tsx
import { SpatialView } from "./spatial/SpatialView";
import { useLoopingPlayback } from "./spatial/useLoopingPlayback";

function Demo({ pattern }) {
  const elapsedMs = useLoopingPlayback(pattern);
  return <SpatialView played={pattern} elapsedMs={elapsedMs} selected={0} />;
}
```

It needs Studio's stylesheet (`styles.css`) for the panel. With reduced motion, `useLoopingPlayback` returns null and the view shows the first step, still. On a public page, keep the "Simulation" label and the note.
