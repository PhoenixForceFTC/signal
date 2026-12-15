import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RIPPLE_INTERVAL_MS, ripplesDue, type ChannelState } from "./channels";

/**
 * The 3D controller for the spatial view. Loaded only when the view is opened in 3D, so three.js
 * never touches the editor's own bundle. Everything is built from primitives in code: there are
 * no model files, and the shape is a generic two-grip controller, not any real product.
 *
 * What it shows, per motor (motor 1 in the left grip, motor 2 in the right):
 * - strength: how far the grip warms toward signal orange, and how far it shakes;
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

const CAMERA_HOME = new THREE.Vector3(0, 2.75, 4.3);
const TARGET_HOME = new THREE.Vector3(0, 0, 0.32);

/** Per motor: where its grip is, and how its movement and ripples are tuned. */
const GRIPS = [
  { key: "motor1", x: -0.8, turn: -0.32, shakeHz: 9, shakeAmp: 0.014, ringMs: 900, ringScale: 1.55, ringWidth: 0.05 },
  { key: "motor2", x: 0.8, turn: 0.32, shakeHz: 15, shakeAmp: 0.008, ringMs: 620, ringScale: 1.2, ringWidth: 0.025 },
] as const;

export default function ControllerScene({ state, reducedMotion, resetSignal, onSlow }: Props) {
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
      <Ground />
      <Controller state={state} animate={animate} />
      {!reducedMotion && <Ripples state={state} />}
      <Controls resetSignal={resetSignal} reducedMotion={reducedMotion} />
      {state.playing && <FrameWatch onSlow={onSlow} />}
    </Canvas>
  );
}

function Controller({ state, animate }: { state: ChannelState; animate: boolean }) {
  const body = useMemo(() => bodyGeometry(), []);
  const grip = useMemo(() => new THREE.CapsuleGeometry(0.26, 0.56, 8, 24), []);
  const gripRefs = useRef<(THREE.Group | null)[]>([]);
  const powers = [state.motor1, state.motor2];

  // Shake: each grip moves on its own, by its own motor's strength, at its own rate.
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    GRIPS.forEach((settings, index) => {
      const group = gripRefs.current[index];
      if (!group) return;
      const power = animate ? (powers[index] ?? 0) : 0;
      const phase = t * Math.PI * 2 * settings.shakeHz;
      group.position.x = settings.x + Math.sin(phase) * settings.shakeAmp * power;
      group.position.y = 0.1 + Math.cos(phase * 1.3) * settings.shakeAmp * 0.6 * power;
    });
  });

  return (
    <group>
      <mesh geometry={body}>
        <meshStandardMaterial color={BODY} roughness={0.62} metalness={0} />
      </mesh>
      {GRIPS.map((settings, index) => {
        const power = powers[index] ?? 0;
        // Playing: the grip turns toward signal orange with strength. Stopped: it darkens with the
        // selected step's strength instead, so orange only ever means "playing now".
        const color = BODY.clone().lerp(state.playing ? SIGNAL : INK_2, power * (state.playing ? 0.85 : 0.55));
        return (
          <group
            key={settings.key}
            ref={(element) => {
              gripRefs.current[index] = element;
            }}
            position={[settings.x, 0.1, 0.38]}
            rotation={[0.2, settings.turn, 0]}
          >
            <mesh geometry={grip} position={[0, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial color={color} roughness={0.58} metalness={0} />
            </mesh>
          </group>
        );
      })}
      <Details />
    </group>
  );
}

/** Sticks, d-pad and face buttons: enough to read as a controller, nothing branded. */
function Details() {
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: INK, roughness: 0.5 }), []);
  const stick = useMemo(() => new THREE.CylinderGeometry(0.15, 0.17, 0.1, 32), []);
  const button = useMemo(() => new THREE.CylinderGeometry(0.06, 0.06, 0.05, 24), []);
  const bar = useMemo(() => new THREE.BoxGeometry(0.26, 0.04, 0.08), []);
  const top = 0.3;
  return (
    <group>
      <mesh geometry={stick} material={material} position={[-0.32, top, 0.12]} />
      <mesh geometry={stick} material={material} position={[0.32, top, 0.12]} />
      <mesh geometry={bar} material={material} position={[-0.68, top, -0.12]} />
      <mesh geometry={bar} material={material} position={[-0.68, top, -0.12]} rotation={[0, Math.PI / 2, 0]} />
      {[
        [0.68, -0.25],
        [0.68, 0.01],
        [0.55, -0.12],
        [0.81, -0.12],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} geometry={button} material={material} position={[x ?? 0, top, z ?? 0]} />
      ))}
    </group>
  );
}

/** A soft contact shadow, drawn once into a texture. No real-time shadows needed. */
function Ground() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const context = canvas.getContext("2d");
    if (context) {
      const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 64);
      gradient.addColorStop(0, "rgba(17,17,16,0.28)");
      gradient.addColorStop(1, "rgba(17,17,16,0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, 128, 128);
    }
    return new THREE.CanvasTexture(canvas);
  }, []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.16, 0.3]} scale={[3.6, 2.2, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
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
 * Ripples on the ground under each grip: one at each pulse's onset, then a steady rhythm for
 * as long as the step lasts. When they start is counted from the playhead (see ripplesDue), so
 * they stay locked to the timeline; only how they spread uses the frame clock.
 */
function Ripples({ state }: { state: ChannelState }) {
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
        mesh.position.set(settings.x * 1.12, -0.155, 0.86);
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
  const controls = useRef<OrbitControls | null>(null);
  const returning = useRef(false);
  const firstReset = useRef(resetSignal);

  useEffect(() => {
    const orbit = new OrbitControls(camera, element);
    orbit.target.copy(TARGET_HOME);
    orbit.enablePan = false;
    orbit.enableDamping = !reducedMotion;
    orbit.dampingFactor = 0.12;
    orbit.rotateSpeed = 0.6;
    orbit.minDistance = 3;
    orbit.maxDistance = 6.5;
    orbit.minPolarAngle = 0.15;
    orbit.maxPolarAngle = 1.4;
    orbit.update();
    const changed = () => invalidate();
    orbit.addEventListener("change", changed);
    controls.current = orbit;
    return () => {
      orbit.removeEventListener("change", changed);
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
      three.camera.position.lerp(CAMERA_HOME, step);
      orbit.target.lerp(TARGET_HOME, step);
      if (three.camera.position.distanceTo(CAMERA_HOME) < 0.002) {
        three.camera.position.copy(CAMERA_HOME);
        orbit.target.copy(TARGET_HOME);
        returning.current = false;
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

/** The body, seen from above as a rounded slab, extruded with a soft bevel. */
function bodyGeometry(): THREE.ExtrudeGeometry {
  const width = 2.3;
  const front = 0.38;
  const back = -0.5;
  const radius = 0.34;
  const left = -width / 2;
  const right = width / 2;
  // Drawn in x and -z, then turned to lie flat.
  const shape = new THREE.Shape();
  shape.moveTo(left + radius, -front);
  shape.lineTo(right - radius, -front);
  shape.quadraticCurveTo(right, -front, right, -front + radius);
  shape.lineTo(right, -back - radius);
  shape.quadraticCurveTo(right, -back, right - radius, -back);
  shape.lineTo(left + radius, -back);
  shape.quadraticCurveTo(left, -back, left, -back - radius);
  shape.lineTo(left, -front + radius);
  shape.quadraticCurveTo(left, -front, left + radius, -front);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 5,
    curveSegments: 24,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0.04, 0);
  return geometry;
}
