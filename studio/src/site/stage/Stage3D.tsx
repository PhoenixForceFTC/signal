import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import modelUrl from "../../spatial/assets/controller.glb?url";
import { RIPPLE_INTERVAL_MS, ripplesDue, type ChannelState } from "../../spatial/channels";
import { easeInOutCubic, easeOutExpo, follow, lerp } from "../motion";

/**
 * The 3D controller for the public pages: the homepage hero and Start. Loaded only after the
 * page has drawn, so three.js never delays the first paint; the 2D drawing shows until then.
 *
 * The model is Studio's own (`spatial/assets/controller.glb`, from "PS5 Controller" by Taohid
 * Animation, CC BY 4.0), shared through the browser cache. Unlike Studio's inspectable view this
 * one is staged: a graticule floor, camera moves between set angles, a little pointer tilt, and
 * labels pinned to the grips. Studio's spatial view is left as it is.
 */

export type StageAngle = "plan" | "hero" | "side" | "front";

export interface Stage3DProps {
  readonly state: ChannelState;
  readonly motion: boolean;
  readonly angle: StageAngle;
  /** Hold the plan view while false, then crane to `angle` when true. Null: no opening move. */
  readonly opening: boolean | null;
  /** A small turn, in radians, that the page sets as it scrolls. */
  readonly turnRef?: RefObject<number>;
  /** Labels kept pinned to the grips: motor 1, then motor 2. */
  readonly pinsRef?: RefObject<(HTMLElement | null)[]>;
  /** Set to a function that asks for a frame, for when something outside the scene changes. */
  readonly wakeRef?: RefObject<(() => void) | null>;
  readonly onReady: () => void;
  readonly onSlow: () => void;
}

// 10100 Labs Paper tokens.
const PAPER = new THREE.Color("#f2efe8");
const BODY = new THREE.Color("#dcd7cc");
const INK = new THREE.Color("#111110");
const INK_2 = new THREE.Color("#3a3935");
const SIGNAL = new THREE.Color("#ff4f00");

/** The model lies face up, 2.6 units wide, centred; its grip ends rest on this plane. */
const FLOOR_Y = -0.533;
const TARGET = new THREE.Vector3(0, 0.02, -0.12);
/** Where the labels attach: the lower half of each grip, where its motor's zone is. */
const ANCHORS = [new THREE.Vector3(-1.02, -0.2, 0.52), new THREE.Vector3(1.02, -0.2, 0.52)];

/** Per motor, as in Studio: the heavy motor shakes slower and wider, the light one faster and finer. */
const GRIPS = [
  { x: -1.1, z: 0.67, shakeHz: 9, shakeAmp: 0.014, ringMs: 900, ringScale: 1.05, ringWidth: 0.05, interval: RIPPLE_INTERVAL_MS.motor1 },
  { x: 1.1, z: 0.67, shakeHz: 15, shakeAmp: 0.008, ringMs: 620, ringScale: 0.8, ringWidth: 0.025, interval: RIPPLE_INTERVAL_MS.motor2 },
] as const;

/** The set camera angles, around the controller, for a stage about 1.5 times as wide as tall. */
const ANGLES: Record<StageAngle, { radius: number; phi: number; theta: number }> = {
  plan: { radius: 7.4, phi: 0.04, theta: 0 },
  hero: { radius: 5.3, phi: 0.98, theta: 0.5 },
  side: { radius: 5.2, phi: 1.08, theta: -0.7 },
  front: { radius: 5.5, phi: 1.2, theta: 0.06 },
};

function sphericalFor(angle: StageAngle, aspect: number): THREE.Spherical {
  const { radius, phi, theta } = ANGLES[angle];
  // A narrower stage moves the camera back so the controller is never cropped; a wider, shorter
  // one (a phone's strip) moves it in a little so the controller isn't lost in floor.
  const fit = Math.min(2, Math.max(0.82, 1.5 / Math.max(aspect, 0.5)));
  return new THREE.Spherical(radius * fit, phi, theta);
}

// ---------- The model (as Studio's ControllerScene loads it) ----------

interface Model {
  paper: THREE.BufferGeometry;
  ink: THREE.BufferGeometry;
  detail: THREE.BufferGeometry;
}

let modelPromise: Promise<Model> | null = null;

/** Starts the model download, once per page. Also called early, to overlap with the page's own arrival. */
export function preloadModel(): Promise<Model> {
  modelPromise ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl).then((gltf) => {
    const part = (name: keyof Model) => {
      const mesh = gltf.scene.getObjectByName(name);
      if (!(mesh instanceof THREE.Mesh)) throw new Error(`The controller model has no "${name}" part.`);
      // Stored quantised with the scale on the node: unpack to floats before applying it.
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

/** 0 on the body, 1 on the lower half of each grip (x: left, y: right), with a short blend. */
function gripWeights(geometry: THREE.BufferGeometry): THREE.BufferAttribute {
  const position = geometry.getAttribute("position");
  const weights = new Float32Array(position.count * 2);
  const smooth = (from: number, to: number, value: number) => {
    const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    weights[i * 2 + (x < 0 ? 0 : 1)] = smooth(0.3, 0.36, position.getZ(i)) * smooth(0.42, 0.5, Math.abs(x));
  }
  return new THREE.BufferAttribute(weights, 2);
}

type GripUniforms = readonly [{ value: THREE.Color }, { value: THREE.Color }];

function shellMaterial(grips: GripUniforms): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.62, metalness: 0 });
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

// ---------- The scene ----------

export default function Stage3D(props: Stage3DProps) {
  const model = use(preloadModel());
  return (
    <Canvas
      flat
      dpr={[1, 1.75]}
      frameloop="demand"
      camera={{ position: [0, 6.4, 0.3], fov: 30, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: "default" }}
      scene={{ environmentIntensity: 0.32 }}
    >
      <Lights />
      <Floor />
      <Scene model={model} {...props} />
    </Canvas>
  );
}

function Lights() {
  const gl = useThree((three) => three.gl);
  // A soft studio environment gives the plastic a little sheen. Made once, on the GPU, and
  // attached to the scene as its environment.
  const environment = useMemo(() => {
    const generator = new THREE.PMREMGenerator(gl);
    const texture = generator.fromScene(new RoomEnvironment(), 0.04).texture;
    generator.dispose();
    return texture;
  }, [gl]);
  useEffect(() => () => environment.dispose(), [environment]);
  return (
    <>
      <primitive object={environment} attach="environment" />
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 5, 4]} intensity={1.35} />
      <directionalLight position={[-4, 2.5, -1]} intensity={0.45} />
      <directionalLight position={[0, 2.5, -5]} intensity={0.7} />
    </>
  );
}

/**
 * The bench: a graticule like the scope's, 0.25 units a square with a heavier line every unit,
 * fading into the paper towards its edges so it has no hard border.
 */
function Floor() {
  const geometry = useMemo(() => {
    const positions: number[] = [];
    const colors: number[] = [];
    const minor = new THREE.Color("#d6d1c6");
    const major = new THREE.Color("#b3ada2");
    const half = { x: 3.4, z: 2.5 };
    const step = 0.25;
    const color = new THREE.Color();
    const vertex = (x: number, z: number, line: THREE.Color) => {
      const r = Math.hypot(x / half.x, (z - 0.2) / half.z);
      const fade = Math.min(1, Math.max(0, (1 - r) / 0.7));
      color.copy(PAPER).lerp(line, fade * fade);
      positions.push(x, FLOOR_Y - 0.003, z);
      colors.push(color.r, color.g, color.b);
    };
    for (let i = -half.x / step; i <= half.x / step; i += 1) {
      const x = i * step;
      const line = i % 4 === 0 ? major : minor;
      for (let z = -half.z; z < half.z - 1e-6; z += step) {
        vertex(x, z, line);
        vertex(x, z + step, line);
      }
    }
    for (let j = -half.z / step; j <= half.z / step; j += 1) {
      const z = j * step;
      const line = j % 4 === 0 ? major : minor;
      for (let x = -half.x; x < half.x - 1e-6; x += step) {
        vertex(x, z, line);
        vertex(x + step, z, line);
      }
    }
    const lines = new THREE.BufferGeometry();
    lines.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    lines.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return lines;
  }, []);
  const material = useMemo(() => new THREE.LineBasicMaterial({ vertexColors: true }), []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return <lineSegments geometry={geometry} material={material} />;
}

interface Tween {
  from: THREE.Spherical;
  to: THREE.Spherical;
  start: number;
  duration: number;
  ease: (t: number) => number;
}

interface Ring {
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  age: number;
  life: number;
  scale: number;
  power: number;
  active: boolean;
}

function Scene({ model, state, motion, angle, opening, turnRef, pinsRef, wakeRef, onReady, onSlow }: Stage3DProps & { model: Model }) {
  const camera = useThree((three) => three.camera);
  const size = useThree((three) => three.size);
  const element = useThree((three) => three.gl.domElement);
  const invalidate = useThree((three) => three.invalidate);
  const aspect = size.width / Math.max(size.height, 1);

  const group = useRef<THREE.Group>(null);
  const floorRings = useRef<THREE.Group>(null);
  const latest = useRef(state);
  const levels = useRef([0, 0]);
  const tilt = useRef({ x: 0, y: 0, toX: 0, toY: 0, yaw: 0 });
  const where = useRef<THREE.Spherical | null>(null);
  const tween = useRef<Tween | null>(null);
  const shown = useRef<StageAngle | null>(null);
  const rings = useRef<Ring[][]>([[], []]);
  const previousMs = useRef<number | null>(null);
  const readyCall = useRef(onReady);
  const slowCall = useRef(onSlow);
  const frames = useRef({ count: 0, time: 0, reported: false });

  const grips = useMemo<GripUniforms>(() => [{ value: BODY.clone() }, { value: BODY.clone() }], []);
  const paper = useMemo(() => shellMaterial(grips), [grips]);
  const ink = useMemo(() => new THREE.MeshStandardMaterial({ color: INK, roughness: 0.38, metalness: 0 }), []);
  const detail = useMemo(() => new THREE.MeshStandardMaterial({ color: INK_2, roughness: 0.5, metalness: 0 }), []);
  useEffect(() => () => [paper, ink, detail].forEach((material) => material.dispose()), [paper, ink, detail]);

  useEffect(() => {
    latest.current = state;
    readyCall.current = onReady;
    slowCall.current = onSlow;
  });
  // A new playhead position is a reason to draw.
  useEffect(() => invalidate(), [state, invalidate]);

  // Let the page ask for frames (it scrolls, and the controller turns a little).
  useEffect(() => {
    if (!wakeRef) return;
    wakeRef.current = invalidate;
    return () => {
      wakeRef.current = null;
    };
  }, [wakeRef, invalidate]);

  // Tell the page once the first frame with the controller is on screen.
  useEffect(() => {
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => readyCall.current()));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Where the camera should be. A change starts a crane move; with Motion off it cuts.
  const desired: StageAngle = opening === false ? "plan" : angle;
  useEffect(() => {
    const to = sphericalFor(desired, aspect);
    const from = where.current;
    const first = from === null;
    const previous = shown.current;
    shown.current = desired;
    if (first && desired !== "plan" && motion) {
      // Arriving: settle in from a little higher and further away.
      where.current = new THREE.Spherical(to.radius * 1.18, to.phi - 0.22, to.theta + 0.28);
      tween.current = { from: where.current.clone(), to, start: -1, duration: 1700, ease: easeOutExpo };
    } else if (first || !motion) {
      where.current = to.clone();
      tween.current = null;
    } else if (previous === "plan") {
      tween.current = { from: from.clone(), to, start: -1, duration: 1900, ease: easeOutExpo };
    } else {
      tween.current = { from: from.clone(), to, start: -1, duration: 1100, ease: easeInOutCubic };
    }
    invalidate();
  }, [desired, aspect, motion, opening, invalidate]);

  // Pointer tilt: the controller leans a few degrees toward a fine pointer over the stage.
  useEffect(() => {
    if (!motion || !window.matchMedia?.("(pointer: fine)").matches) return;
    const move = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      tilt.current.toX = ((event.clientX - box.left) / box.width) * 2 - 1;
      tilt.current.toY = ((event.clientY - box.top) / box.height) * 2 - 1;
      invalidate();
    };
    const leave = () => {
      tilt.current.toX = 0;
      tilt.current.toY = 0;
      invalidate();
    };
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerleave", leave);
    return () => {
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", leave);
      leave();
    };
  }, [element, motion, invalidate]);

  // Ripples spread on the floor under each grip: a pool of rings per motor, reused.
  useEffect(() => {
    const parent = floorRings.current;
    if (!parent) return;
    const pools = GRIPS.map((grip) =>
      Array.from({ length: 10 }, () => {
        const mesh = new THREE.Mesh(
          new THREE.RingGeometry(1 - grip.ringWidth, 1, 72),
          new THREE.MeshBasicMaterial({ color: SIGNAL, transparent: true, opacity: 0, depthWrite: false }),
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(grip.x, FLOOR_Y + 0.004, grip.z);
        mesh.visible = false;
        parent.add(mesh);
        return { mesh, age: 0, life: grip.ringMs, scale: grip.ringScale, power: 0, active: false };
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

  const anchor = useMemo(() => new THREE.Vector3(), []);

  useFrame((three, delta) => {
    const now = three.clock.elapsedTime * 1000;
    const dt = Math.min(delta * 1000, 64);
    const current = latest.current;
    let busy = false;

    // Camera: follow the crane move, if one is running.
    const move = tween.current;
    const at = where.current;
    if (move && at) {
      if (move.start < 0) move.start = now;
      const t = Math.min(1, (now - move.start) / move.duration);
      const k = move.ease(t);
      at.set(lerp(move.from.radius, move.to.radius, k), lerp(move.from.phi, move.to.phi, k), lerp(move.from.theta, move.to.theta, k));
      if (t >= 1) tween.current = null;
      else busy = true;
    }
    if (at) {
      camera.position.setFromSpherical(at).add(TARGET);
      camera.lookAt(TARGET);
    }

    // Motors: each grip's level follows its motor like a meter, so orange can't strobe.
    const targets = current.playing ? [current.motor1, current.motor2] : [0, 0];
    levels.current = levels.current.map((level, index) => follow(level, targets[index] ?? 0, dt));
    levels.current.forEach((level, index) => {
      grips[index]?.value.copy(BODY).lerp(SIGNAL, level * 0.85);
      if (level > 0.002) busy = true;
    });
    if (current.playing) busy = true;

    // The whole controller: pointer tilt, the page's turn, and each motor's shake.
    const lean = tilt.current;
    const settle = 1 - Math.exp(-dt / 140);
    lean.x += (lean.toX - lean.x) * settle;
    lean.y += (lean.toY - lean.y) * settle;
    const turn = turnRef?.current ?? 0;
    lean.yaw += (turn - lean.yaw) * settle;
    if (Math.abs(lean.toX - lean.x) + Math.abs(lean.toY - lean.y) + Math.abs(turn - lean.yaw) > 0.0005) busy = true;
    const body = group.current;
    if (body) {
      let x = 0;
      let y = 0;
      if (motion) {
        GRIPS.forEach((grip, index) => {
          const phase = (now / 1000) * Math.PI * 2 * grip.shakeHz;
          const level = levels.current[index] ?? 0;
          x += Math.sin(phase) * grip.shakeAmp * level;
          y += Math.cos(phase * 1.3) * grip.shakeAmp * 0.6 * level;
        });
      }
      body.position.set(x, y, 0);
      body.rotation.set(lean.y * 0.07, lean.x * 0.16 + lean.yaw, 0);
      body.updateMatrixWorld();
    }

    // Ripples, locked to the playhead like Studio's.
    const elapsed = current.elapsedMs;
    const previous = previousMs.current;
    previousMs.current = elapsed;
    const before = elapsed === null ? null : previous !== null && previous <= elapsed ? previous : Math.max(-1, elapsed - 40);
    rings.current.forEach((pool, motor) => {
      const power = motor === 0 ? current.motor1 : current.motor2;
      const grip = GRIPS[motor];
      const due =
        motion && grip && elapsed !== null && power > 0
          ? ripplesDue(before ?? elapsed, elapsed, current.startMs, current.endMs, grip.interval)
          : 0;
      for (let i = 0; i < due; i += 1) {
        const ring = pool.find((candidate) => !candidate.active);
        if (ring) Object.assign(ring, { age: 0, power, active: true });
      }
      for (const ring of pool) {
        if (!ring.active) continue;
        busy = true;
        ring.age += dt;
        if (power === 0 || elapsed === null) ring.age = Math.max(ring.age, ring.life - 150);
        const progress = ring.age / ring.life;
        if (progress >= 1) {
          ring.active = false;
          ring.mesh.visible = false;
          continue;
        }
        const grow = 1 - (1 - progress) ** 3;
        const radius = 0.25 + grow * ring.scale;
        ring.mesh.visible = true;
        ring.mesh.scale.set(radius, radius, radius);
        ring.mesh.material.opacity = (1 - progress) * 0.6 * ring.power;
      }
    });

    // Labels: pin each one to its grip, in the canvas's own pixels.
    const labels = pinsRef?.current;
    if (labels && body) {
      labels.forEach((label, index) => {
        const point = ANCHORS[index];
        if (!label || !point) return;
        anchor.copy(point).applyMatrix4(body.matrixWorld).project(camera);
        const x = ((anchor.x + 1) / 2) * size.width;
        const y = ((1 - anchor.y) / 2) * size.height;
        label.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        label.dataset.placed = "";
        // Near the stage's bottom edge, the label goes above its grip instead of below.
        label.toggleAttribute("data-up", y > size.height - 52);
      });
    }

    // Too slow while playing (under about 20 frames a second for two seconds): fall back to 2D.
    if (current.playing && delta < 0.25) {
      const watch = frames.current;
      watch.count += 1;
      watch.time += delta;
      if (watch.time >= 2) {
        if (!watch.reported && watch.time / watch.count > 0.05) {
          watch.reported = true;
          slowCall.current();
        }
        watch.count = 0;
        watch.time = 0;
      }
    }

    if (busy) invalidate();
  });

  return (
    <>
      <group ref={group}>
        <mesh geometry={model.paper} material={paper} />
        <mesh geometry={model.ink} material={ink} />
        <mesh geometry={model.detail} material={detail} />
      </group>
      <group ref={floorRings} />
    </>
  );
}
