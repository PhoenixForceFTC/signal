import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RIPPLE_INTERVAL_MS, ripplesDue, type ChannelState } from "./channels";
import modelUrl from "./assets/controller.glb?url";

/**
 * The 3D controller for the spatial view. Loaded only when the view is opened in 3D, so three.js
 * and the model never touch the editor's own bundle.
 *
 * The model is "PS5 Controller" by Taohid Animation (CC BY 4.0), slimmed for this view: geometry
 * only, no logo, in three groups (paper shell, ink body and buttons, darker sticks) that are
 * drawn in Studio's own colours. See docs/spatial-view.md for what was changed.
 *
 * What it shows, per motor (motor 1 in the left grip, motor 2 in the right):
 * - strength: how far the lower half of its grip warms toward signal orange, and how far the
 *   controller shakes;
 * - duration: the grip stays warm and keeps sending ripples for exactly as long as the step;
 * - silence: nothing moves and the grip returns to plain plastic.
 * The heavy motor shakes slower and wider with slower, thicker ripples; the light one faster
 * and finer. Its colour and level follow the same `state` the timeline's playhead is drawn from.
 */

interface Props {
  state: ChannelState;
  reducedMotion: boolean;
  /** Changes when Reset view is pressed. */
  resetSignal: number;
  /** Called if frames are too slow while playing, so the panel can fall back to 2D. */
  onSlow: () => void;
}

// 10100 Labs Paper tokens.
const BODY = new THREE.Color("#dcd7cc");
const INK = new THREE.Color("#111110");
const INK_2 = new THREE.Color("#3a3935");
const SIGNAL = new THREE.Color("#ff4f00");

const CAMERA_HOME = new THREE.Vector3(0, 2.75, 3.95);
const TARGET_HOME = new THREE.Vector3(0, -0.07, -0.03);
/** The stage shape CAMERA_HOME frames well. Narrower stages (phones) move the camera back. */
const HOME_ASPECT = 1.72;

/** Where the camera starts for a stage of this shape: further back when narrow, so it never crops. */
function cameraHome(aspect: number): THREE.Vector3 {
  const back = Math.max(1, HOME_ASPECT / Math.max(aspect, 0.5));
  return CAMERA_HOME.clone().sub(TARGET_HOME).multiplyScalar(back).add(TARGET_HOME);
}
/** The model lies face up, 2.6 units wide, centred; its grip ends rest on this plane. */
const FLOOR_Y = -0.533;

/** Per motor: where its grip ends, and how its movement and ripples are tuned. */
const GRIPS = [
  { key: "motor1", x: -1.1, z: 0.67, shakeHz: 9, shakeAmp: 0.014, ringMs: 900, ringScale: 1.05, ringWidth: 0.05 },
  { key: "motor2", x: 1.1, z: 0.67, shakeHz: 15, shakeAmp: 0.008, ringMs: 620, ringScale: 0.8, ringWidth: 0.025 },
] as const;

interface Model {
  paper: THREE.BufferGeometry;
  ink: THREE.BufferGeometry;
  detail: THREE.BufferGeometry;
}

let modelPromise: Promise<Model> | null = null;

/** Loads the model once per page. A failure reaches SceneBoundary, which shows 2D instead. */
function loadModel(): Promise<Model> {
  modelPromise ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl).then((gltf) => {
    const part = (name: keyof Model) => {
      const mesh = gltf.scene.getObjectByName(name);
      if (!(mesh instanceof THREE.Mesh)) throw new Error(`The controller model has no "${name}" part.`);
      // Stored quantised (16-bit positions, 8-bit normals) with the scale on the node. Unpack to
      // floats first: scaling a normalised attribute in place would clamp it to ±1.
      const source = mesh.geometry as THREE.BufferGeometry;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", floats(source.getAttribute("position")));
      geometry.setAttribute("normal", floats(source.getAttribute("normal")));
      geometry.setIndex(source.getIndex());
      mesh.updateMatrixWorld(true);
      return geometry.applyMatrix4(mesh.matrixWorld);
    };
    const paper = part("paper");
    paper.setAttribute("grip", gripWeights(paper));
    return { paper, ink: part("ink"), detail: part("detail") };
  });
  return modelPromise;
}

function floats(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute {
  const out = new Float32Array(attribute.count * 3);
  for (let i = 0; i < attribute.count; i += 1) {
    out[i * 3] = attribute.getX(i);
    out[i * 3 + 1] = attribute.getY(i);
    out[i * 3 + 2] = attribute.getZ(i);
  }
  return new THREE.BufferAttribute(out, 3);
}

/**
 * How much each vertex of the shell belongs to each motor's zone: 0 on the body, 1 on the lower
 * half of each grip (x: left grip, y: right grip), with a short blend so the edge is crisp but
 * not jagged along the mesh's triangles.
 */
function gripWeights(geometry: THREE.BufferGeometry): THREE.BufferAttribute {
  const position = geometry.getAttribute("position");
  const weights = new Float32Array(position.count * 2);
  const smooth = (from: number, to: number, value: number) => {
    const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const weight = smooth(0.3, 0.36, position.getZ(i)) * smooth(0.42, 0.5, Math.abs(x));
    weights[i * 2 + (x < 0 ? 0 : 1)] = weight;
  }
  return new THREE.BufferAttribute(weights, 2);
}

export default function ControllerScene({ state, reducedMotion, resetSignal, onSlow }: Props) {
  // Suspends until the model has loaded; SpatialView shows the 2D drawing meanwhile.
  const model = use(loadModel());
  const animate = state.playing && !reducedMotion;
  return (
    <Canvas
      flat
      dpr={[1, 1.75]}
      frameloop={animate ? "always" : "demand"}
      camera={{ position: CAMERA_HOME.toArray(), fov: 30, near: 0.1, far: 50 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
    >
      <ambientLight intensity={0.75} />
      <directionalLight position={[2.5, 4, 3]} intensity={1.5} />
      <directionalLight position={[-3, 2, -2.5]} intensity={0.55} />
      <Controller model={model} state={state} animate={animate} />
      {!reducedMotion && <Ripples state={state} />}
      <Controls resetSignal={resetSignal} reducedMotion={reducedMotion} />
      {state.playing && <FrameWatch onSlow={onSlow} />}
    </Canvas>
  );
}

function Controller({ model, state, animate }: { model: Model; state: ChannelState; animate: boolean }) {
  const group = useRef<THREE.Group>(null);
  const grips = useMemo<GripUniforms>(() => [{ value: BODY.clone() }, { value: BODY.clone() }], []);
  const paper = useMemo(() => shellMaterial(grips), [grips]);
  const ink = useMemo(() => new THREE.MeshStandardMaterial({ color: INK, roughness: 0.42, metalness: 0 }), []);
  const detail = useMemo(() => new THREE.MeshStandardMaterial({ color: INK_2, roughness: 0.55, metalness: 0 }), []);
  useEffect(() => () => [paper, ink, detail].forEach((material) => material.dispose()), [paper, ink, detail]);

  const invalidate = useThree((three) => three.invalidate);
  const powers = [state.motor1, state.motor2];
  const { motor1, motor2, playing } = state;

  // Playing: a grip turns toward signal orange with strength. Stopped: it darkens with the selected
  // step's strength instead, so orange only ever means "playing now". These are uniforms, not
  // props, so ask for a frame: when stopped the scene only draws on demand.
  useEffect(() => {
    [motor1, motor2].forEach((power, index) => {
      grips[index]?.value.copy(BODY).lerp(playing ? SIGNAL : INK_2, power * (playing ? 0.85 : 0.7));
    });
    invalidate();
  }, [grips, motor1, motor2, playing, invalidate]);

  // Shake: the whole controller moves, each motor adding its own rate and reach by its strength.
  useFrame(({ clock }) => {
    const target = group.current;
    if (!target) return;
    const t = clock.elapsedTime;
    let x = 0;
    let y = 0;
    GRIPS.forEach((settings, index) => {
      const power = animate ? (powers[index] ?? 0) : 0;
      const phase = t * Math.PI * 2 * settings.shakeHz;
      x += Math.sin(phase) * settings.shakeAmp * power;
      y += Math.cos(phase * 1.3) * settings.shakeAmp * 0.6 * power;
    });
    target.position.set(x, y, 0);
  });

  // When playback stops the scene draws on demand only: put the controller back at rest first.
  useEffect(() => {
    if (animate) return;
    group.current?.position.set(0, 0, 0);
    invalidate();
  }, [animate, invalidate]);

  return (
    <group ref={group}>
      <mesh geometry={model.paper} material={paper} />
      <mesh geometry={model.ink} material={ink} />
      <mesh geometry={model.detail} material={detail} />
    </group>
  );
}

/** Each grip's colour, as shader uniforms: [motor 1, motor 2]. */
type GripUniforms = readonly [{ value: THREE.Color }, { value: THREE.Color }];

/**
 * The paper shell, with each grip's zone mixed toward its motor's colour on the GPU. Only two
 * colours change per frame; the zones themselves are fixed weights on the geometry.
 */
function shellMaterial(grips: GripUniforms): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.6, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.gripColor1 = grips[0];
    shader.uniforms.gripColor2 = grips[1];
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 grip;\nvarying vec2 vGrip;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGrip = grip;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 gripColor1;\nuniform vec3 gripColor2;\nvarying vec2 vGrip;")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, gripColor1, vGrip.x);\ndiffuseColor.rgb = mix(diffuseColor.rgb, gripColor2, vGrip.y);",
      );
  };
  return material;
}

interface Ring {
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  age: number;
  life: number;
  scale: number;
  power: number;
  active: boolean;
}

/**
 * Ripples on the floor under each grip's end: one at each pulse's onset, then a steady rhythm for
 * as long as the step lasts. When they start is counted from the playhead (see ripplesDue), so
 * they stay locked to the timeline; only how they spread uses the frame clock.
 */
function Ripples({ state }: { state: ChannelState }) {
  const invalidate = useThree((three) => three.invalidate);
  const latest = useRef(state);
  const previousMs = useRef<number | null>(null);
  const group = useRef<THREE.Group>(null);
  const rings = useRef<Ring[][]>([[], []]);

  useEffect(() => {
    latest.current = state;
  });

  useEffect(() => {
    const parent = group.current;
    if (!parent) return;
    const pools = GRIPS.map((settings) =>
      Array.from({ length: 10 }, () => {
        const mesh = new THREE.Mesh(
          new THREE.RingGeometry(1 - settings.ringWidth, 1, 64),
          new THREE.MeshBasicMaterial({ color: SIGNAL, transparent: true, opacity: 0, depthWrite: false }),
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(settings.x, FLOOR_Y + 0.005, settings.z);
        mesh.visible = false;
        parent.add(mesh);
        return { mesh, age: 0, life: settings.ringMs, scale: settings.ringScale, power: 0, active: false };
      }),
    );
    rings.current = pools;
    return () => {
      pools.flat().forEach(({ mesh }) => {
        parent.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      });
    };
  }, []);

  // Stopped, the scene draws on demand, so a ripple mid-fade would stay on screen: clear them.
  useEffect(() => {
    if (state.playing) return;
    for (const ring of rings.current.flat()) {
      ring.active = false;
      ring.mesh.visible = false;
    }
    invalidate();
  }, [state.playing, invalidate]);

  useFrame((_, delta) => {
    const now = latest.current;
    const elapsed = now.elapsedMs;
    const before = previousMs.current;
    previousMs.current = elapsed;
    const powers = [now.motor1, now.motor2];

    rings.current.forEach((pool, motor) => {
      const power = powers[motor] ?? 0;
      const interval = motor === 0 ? RIPPLE_INTERVAL_MS.motor1 : RIPPLE_INTERVAL_MS.motor2;
      const due =
        elapsed !== null && power > 0
          ? ripplesDue(before ?? elapsed - 1, elapsed, now.startMs, now.endMs, interval)
          : 0;
      for (let i = 0; i < due; i += 1) {
        const ring = pool.find((candidate) => !candidate.active);
        if (ring) Object.assign(ring, { age: 0, power, active: true });
      }
      for (const ring of pool) {
        if (!ring.active) continue;
        ring.age += delta * 1000;
        // When its motor goes quiet, a ripple dies out within 150 ms, so a pause looks quiet.
        if (power === 0 || elapsed === null) ring.age = Math.max(ring.age, ring.life - 150);
        const progress = ring.age / ring.life;
        if (progress >= 1) {
          ring.active = false;
          ring.mesh.visible = false;
          continue;
        }
        const eased = 1 - (1 - progress) ** 3;
        const size = 0.25 + eased * ring.scale;
        ring.mesh.visible = true;
        ring.mesh.scale.set(size, size, size);
        ring.mesh.material.opacity = (1 - progress) * 0.55 * ring.power;
      }
    });
  });

  return <group ref={group} />;
}

/** Turn and inspect: drag to orbit, scroll or pinch to zoom, within sensible limits. No panning. */
function Controls({ resetSignal, reducedMotion }: { resetSignal: number; reducedMotion: boolean }) {
  const camera = useThree((three) => three.camera);
  const element = useThree((three) => three.gl.domElement);
  const invalidate = useThree((three) => three.invalidate);
  const aspect = useThree((three) => three.size.width / Math.max(three.size.height, 1));
  const controls = useRef<OrbitControls | null>(null);
  const returning = useRef(false);
  const moved = useRef(false);
  const firstReset = useRef(resetSignal);
  const home = useMemo(() => cameraHome(aspect), [aspect]);

  // Fit the starting view to the stage, unless the person has already turned it themselves.
  useEffect(() => {
    if (moved.current) return;
    camera.position.copy(home);
    controls.current?.target.copy(TARGET_HOME);
    controls.current?.update();
    invalidate();
  }, [camera, home, invalidate]);

  useEffect(() => {
    const orbit = new OrbitControls(camera, element);
    orbit.target.copy(TARGET_HOME);
    orbit.enablePan = false;
    orbit.enableDamping = !reducedMotion;
    orbit.dampingFactor = 0.12;
    orbit.rotateSpeed = 0.6;
    orbit.minDistance = 3;
    orbit.maxDistance = 8;
    orbit.minPolarAngle = 0.15;
    orbit.maxPolarAngle = 1.4;
    orbit.update();
    const changed = () => invalidate();
    const started = () => {
      moved.current = true;
    };
    orbit.addEventListener("change", changed);
    orbit.addEventListener("start", started);
    controls.current = orbit;
    return () => {
      orbit.removeEventListener("change", changed);
      orbit.removeEventListener("start", started);
      orbit.dispose();
      controls.current = null;
    };
  }, [camera, element, invalidate, reducedMotion]);

  // Reset view: glide home over about half a second, or jump there with reduced motion.
  useEffect(() => {
    if (resetSignal === firstReset.current) return;
    returning.current = true;
    invalidate();
  }, [resetSignal, invalidate]);

  useFrame((three, delta) => {
    const orbit = controls.current;
    if (!orbit) return;
    if (returning.current) {
      const step = reducedMotion ? 1 : 1 - Math.exp(-delta * 9);
      three.camera.position.lerp(home, step);
      orbit.target.lerp(TARGET_HOME, step);
      if (three.camera.position.distanceTo(home) < 0.002) {
        three.camera.position.copy(home);
        orbit.target.copy(TARGET_HOME);
        returning.current = false;
        moved.current = false;
      }
      three.invalidate();
    }
    orbit.update();
  });

  return null;
}

/** Falls back to 2D if playback renders below about 20 frames a second for two seconds. */
function FrameWatch({ onSlow }: { onSlow: () => void }) {
  const frames = useRef({ count: 0, time: 0, reported: false });
  useFrame((_, delta) => {
    const watch = frames.current;
    watch.count += 1;
    watch.time += delta;
    if (watch.time >= 2) {
      if (!watch.reported && watch.time / watch.count > 0.05) {
        watch.reported = true;
        onSlow();
      }
      watch.count = 0;
      watch.time = 0;
    }
  });
  return null;
}
