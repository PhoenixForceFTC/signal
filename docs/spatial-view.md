# Spatial view

An optional panel in Studio's **03 Experience** area that shows where on a controller each rumble motor is, and what it is doing at each moment of a pattern. Open it with **Spatial view**. It is closed by default, and nothing of it loads until it is opened.

It is a **simulation**. It is labelled as one on screen, and it is not a model of any real controller.

## What it shows

| In the pattern | In the spatial view |
| --- | --- |
| Motor 1 | The left grip, usually the heavy motor |
| Motor 2 | The right grip, usually the light motor |
| Strength | While playing, the grip turns toward signal orange and shakes, both in proportion to strength. When stopped, it darkens with the selected step's strength instead, so orange only ever means "playing now". Beside it, an exact percentage and a bar |
| Duration | The grip stays lit and keeps sending ripples for exactly as long as the step |
| Silence | Nothing moves, the grip is plain, and its readout says Off. Ripples from the step before die out within 150 ms |
| Motor character | The heavy motor shakes slower and wider, with slower, thicker ripples; the light motor faster and finer. This is a visual cue for which channel is which, not a measurement |

**Timing.** During playback the view reads the preview engine's playhead, the same `elapsedMs` the timeline's playhead is drawn from, in the same render. So the timeline and the controller always show the same step. When ripples start is counted from the playhead (`ripplesDue` in `spatial/channels.ts`), not from the frame rate. When stopped, the view shows the selected step, so it follows editing too.

Checked in Chromium with software WebGL: at every sample during playback, the timeline's playing step matched the spatial view's step, and the readouts matched the pattern's values for that step. It drew about 60 frames a second while playing. It has not been checked on a range of real GPUs or phones.

**Not shown, on purpose.** Real motors take time to spin up and stop, controllers place and tune their motors differently, and the browser's own rumble may not match the Driver Station's. The view does not pretend to model any of that, and says so.

## Using it

- **3D or 2D.** 3D is a controller you can turn: drag to rotate, scroll or pinch to zoom, **Reset view** to go back. 2D is a light drawing from above showing the same values. The choice is remembered.
- **Falls back to 2D** by itself when the browser has no WebGL, when the 3D view fails to start, or when playback draws below about 20 frames a second for two seconds. A note says why. The editor always comes first.
- **Reduced motion:** nothing shakes or ripples, the camera does not glide, and colour and the exact readouts carry the information.

## How it is built

| File in `studio/src/spatial` | Job |
| --- | --- |
| `channels.ts` | Plain functions: what each motor is doing at a moment, and when ripples are due. Tested in `channels.test.ts` |
| `SpatialView.tsx` | The panel: readouts, 3D or 2D, fallbacks, labels. Small, and loaded with the editor |
| `ControllerScene.tsx` | The 3D scene. Loaded on demand as its own chunk |
| `Controller2D.tsx` | The 2D drawing, also shown while the 3D chunk loads |
| `useLoopingPlayback.ts` | A looping playhead for showing the view outside Studio, without the preview engine |

- **Isolated.** The module reads the played pattern, the playhead and the selected step, and changes nothing. Removing the panel from `App.tsx` removes it entirely.
- **Lazy.** three.js and React Three Fiber are only in the `ControllerScene` chunk, about 250 KB gzipped, downloaded the first time someone opens the 3D view. The editor's own bundle grew by about 8 KB for the panel and the 2D drawing.
- **Rendering on demand.** When stopped, the scene draws only when something changes (turning it, a new step). It draws every frame only while playing.
- **No model files.** The controller is built from primitives in code (an extruded body, capsule grips, cylinders and boxes), so there are no assets to license, load or optimise, and the shape is deliberately generic: two grips, two sticks, a d-pad and four buttons, with no brand's design.

## Dependencies and licences

| Package | Why | Licence |
| --- | --- | --- |
| `three` | WebGL rendering | MIT |
| `@react-three/fiber` | three.js as React components, sharing Studio's state | MIT |
| `@types/three` (dev) | Types | MIT |

All three are only used by the spatial view's lazy chunk.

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
