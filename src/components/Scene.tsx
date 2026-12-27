"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { BOUNDS, CIRCUIT, STOPS } from "@/lib/laps";
import { rig } from "@/lib/rig";

/* The circuit at night: Yas Marina traced from a real pole lap, drawn as light. */

const S = 0.065;
const UP = new THREE.Vector3(0, 1, 0);
const toWorld = ([x, y]: [number, number]) => new THREE.Vector3((x - BOUNDS.cx) * S, 0, (y - BOUNDS.cy) * S);

let circuit: ReturnType<typeof buildCircuit> | null = null;
const useCircuit = () => (circuit ??= buildCircuit());

function buildCircuit() {
  {
    const curve = new THREE.CatmullRomCurve3(CIRCUIT.map(toWorld), true, "centripetal");
    const N = 1400;
    const pts = curve.getPoints(N);
    /* road ribbon and its two edges */
    const half = 0.95;
    const road: number[] = [];
    const left: THREE.Vector3[] = [];
    const right: THREE.Vector3[] = [];
    for (let i = 0; i <= N; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % N];
      const tan = b.clone().sub(a).normalize();
      const side = new THREE.Vector3().crossVectors(UP, tan).normalize();
      const l = a.clone().addScaledVector(side, half);
      const r = a.clone().addScaledVector(side, -half);
      left.push(l.clone().setY(0.03));
      right.push(r.clone().setY(0.03));
      road.push(l.x, 0.01, l.z, r.x, 0.01, r.z);
    }
    const idx: number[] = [];
    for (let i = 0; i < N; i++) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute("position", new THREE.Float32BufferAttribute(road, 3));
    roadGeo.setIndex(idx);
    const tube = (p: THREE.Vector3[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true), N, r, 4, true);
    const center = pts.slice(0, N).map((p) => p.clone().setY(0.06));
    return { curve, roadGeo, leftGeo: tube(left.slice(0, N), 0.035), rightGeo: tube(right.slice(0, N), 0.035), centerGeo: tube(center, 0.07), N };
  }
}

const skyShader = {
  uniforms: { uTime: { value: 0 } },
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `varying vec3 vP; uniform float uTime;
    void main(){
      float h = vP.y;
      vec3 top = vec3(0.012,0.016,0.035);
      vec3 mid = vec3(0.045,0.035,0.085);
      vec3 hor = vec3(0.55,0.17,0.10);
      vec3 c = mix(mid, top, smoothstep(0.02, 0.55, h));
      c = mix(c, hor, pow(1.0 - smoothstep(-0.02, 0.16, abs(h - 0.01)), 2.0) * 0.55);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

const gridShader = {
  uniforms: { uColor: { value: new THREE.Color("#3a4a7a") }, uFade: { value: 140 } },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 vW; uniform vec3 uColor; uniform float uFade;
    float grid(vec2 p, float s){ vec2 g = abs(fract(p / s - 0.5) - 0.5) / fwidth(p / s); return 1.0 - min(min(g.x, g.y), 1.0); }
    void main(){
      float d = length(vW.xz);
      float a = grid(vW.xz, 4.0) * 0.35 + grid(vW.xz, 20.0) * 0.5;
      a *= 1.0 - smoothstep(uFade * 0.35, uFade, d);
      gl_FragColor = vec4(uColor * a, a * 0.6);
    }`,
};

function Track() {
  const { curve, roadGeo, leftGeo, rightGeo, centerGeo, N } = useCircuit();
  const lines = useMemo(() => {
    const mk = (g: THREE.BufferGeometry, color: string, opacity: number, add = false) =>
      new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, toneMapped: false, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    return {
      left: mk(leftGeo, "#a9bbf0", 0.75, true),
      right: mk(rightGeo, "#a9bbf0", 0.75, true),
      center: mk(centerGeo, "#1c2540", 0.9),
      lit: mk(centerGeo, "#ff4a3a", 1, true),
    };
  }, [leftGeo, rightGeo, centerGeo]);
  const car = useRef<THREE.Group>(null);
  const trail = useRef<THREE.Mesh>(null);
  const pylons = useRef<THREE.Group>(null);
  const SEG = 60;
  const trailGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3));
    const col = new Float32Array((SEG + 1) * 6);
    for (let i = 0; i <= SEG; i++) {
      const k = (i / SEG) ** 2;
      col.set([k, k * 0.25, k * 0.18, k * 0.6, k * 0.12, k * 0.1], i * 6);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const id: number[] = [];
    for (let i = 0; i < SEG; i++) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(id);
    return g;
  }, []);
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3() }), []);

  const stopPts = useMemo(() => STOPS.slice(1, 8).map((t) => curve.getPoint(t % 1)), [curve]);

  useFrame(({ clock }) => {
    const t = ((rig.t % 1) + 1) % 1;
    /* the racing line lights up behind the car */
    lines.lit.geometry.setDrawRange(0, Math.floor(Math.min(rig.t, 1) * N) * 4 * 6);
    /* the car and its light trail */
    const ct = (t + 0.003) % 1;
    curve.getPoint(ct, tmp.a);
    curve.getPoint((ct + 0.002) % 1, tmp.b);
    if (car.current) {
      car.current.position.copy(tmp.a);
      car.current.lookAt(tmp.b);
    }
    const seg = SEG;
    const attr = trailGeo.getAttribute("position") as THREE.BufferAttribute;
    const pos = attr.array as Float32Array;
    const span = 0.003 + (Math.min(rig.speed, 340) / 340) * 0.007;
    for (let i = 0; i <= seg; i++) {
      const u = (((ct - span * (1 - i / seg)) % 1) + 1) % 1;
      curve.getPoint(u, tmp.a);
      const w = 0.02 + 0.12 * (i / seg) ** 1.5;
      pos.set([tmp.a.x, 0.1, tmp.a.z, tmp.a.x, 0.1 + w, tmp.a.z], i * 6);
    }
    attr.needsUpdate = true;
    /* the turn markers breathe, and the current one glows */
    pylons.current?.children.forEach((g, i) => {
      const on = rig.active === i + 1 ? 1 : 0;
      const s = 1 + on * (0.35 + Math.sin(clock.elapsedTime * 3) * 0.08);
      g.scale.set(1, s, 1);
      const m = (g.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
      m.opacity = 0.2 + on * 0.45;
    });
  });

  return (
    <group>
      <mesh geometry={roadGeo}>
        <meshBasicMaterial color="#0d1222" />
      </mesh>
      <primitive object={lines.left} />
      <primitive object={lines.right} />
      <primitive object={lines.center} />
      <primitive object={lines.lit} />
      <mesh ref={trail} geometry={trailGeo} frustumCulled={false}>
        <meshBasicMaterial vertexColors transparent side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={car}>
        <mesh position={[0, 0.12, 0]}>
          <boxGeometry args={[0.22, 0.07, 0.62]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.12, -0.33]}>
          <boxGeometry args={[0.26, 0.05, 0.04]} />
          <meshBasicMaterial color="#ff2a1c" toneMapped={false} />
        </mesh>
      </group>
      <group ref={pylons}>
        {stopPts.map((p, i) => (
          <group key={i} position={[p.x, 0, p.z]}>
            <mesh position={[0, 0.9, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 1.8, 6]} />
              <meshBasicMaterial color="#ffb8a8" transparent opacity={0.3} blending={THREE.AdditiveBlending} toneMapped={false} depthWrite={false} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
              <ringGeometry args={[1.05, 1.12, 48]} />
              <meshBasicMaterial color="#ff4a3a" transparent opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} />
            </mesh>
          </group>
        ))}
      </group>
      {/* start and finish line */}
      <StartLine curve={curve} />
    </group>
  );
}

function StartLine({ curve }: { curve: THREE.CatmullRomCurve3 }) {
  const { pos, rot } = useMemo(() => {
    const a = curve.getPoint(0);
    const b = curve.getPoint(0.002);
    return { pos: a, rot: Math.atan2(b.x - a.x, b.z - a.z) };
  }, [curve]);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 8;
    const g = c.getContext("2d")!;
    for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) {
      g.fillStyle = (x + y) % 2 ? "#f4f6fb" : "#0b0e18";
      g.fillRect(x * 4, y * 4, 4, 4);
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    return t;
  }, []);
  return (
    <mesh position={[pos.x, 0.04, pos.z]} rotation={[-Math.PI / 2, 0, rot]}>
      <planeGeometry args={[1.9, 0.24]} />
      <meshBasicMaterial map={tex} />
    </mesh>
  );
}

function City() {
  const geo = useMemo(() => {
    let seed = 26;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const p: number[] = [];
    const c: number[] = [];
    const warm = new THREE.Color("#ffb47a");
    const cool = new THREE.Color("#8fb0ff");
    for (let i = 0; i < 2600; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 70 + rnd() ** 0.6 * 160;
      const h = rnd() < 0.15 ? rnd() * 18 : rnd() * 2;
      p.push(Math.cos(a) * r, h, Math.sin(a) * r);
      const col = (rnd() < 0.7 ? warm : cool).clone().multiplyScalar(0.4 + rnd() * 0.8);
      c.push(col.r, col.g, col.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
    return g;
  }, []);
  return (
    <points geometry={geo}>
      <pointsMaterial size={0.9} vertexColors transparent opacity={0.9} sizeAttenuation blending={THREE.AdditiveBlending} depthWrite={false} />
    </points>
  );
}

function Rig() {
  const { camera, scene } = useThree();
  const { curve } = useCircuit();
  const s = useMemo(
    () => ({
      t: 0,
      dwell: 0,
      crane: 0,
      eye: new THREE.Vector3(0, 40, 60),
      look: new THREE.Vector3(),
      p: new THREE.Vector3(),
      q: new THREE.Vector3(),
      side: new THREE.Vector3(),
      e: new THREE.Vector3(),
      l: new THREE.Vector3(),
      first: true,
    }),
    [],
  );

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const k = rig.reduced ? 1 : 1 - Math.exp(-dt * (rig.rewind ? 9 : 4));
    s.t += (rig.t - s.t) * k;
    s.dwell += (rig.dwell - s.dwell) * (rig.reduced ? 1 : 1 - Math.exp(-dt * 2.5));
    s.crane += (rig.crane - s.crane) * (rig.reduced ? 1 : 1 - Math.exp(-dt * 1.8));
    const t = ((s.t % 1) + 1) % 1;

    curve.getPoint(t, s.p);
    curve.getPoint((t + 0.012) % 1, s.q);
    const tan = s.q.clone().sub(s.p).normalize();
    s.side.crossVectors(UP, tan).normalize();

    /* chase camera, low behind the car */
    const back = curve.getPoint((t - 0.011 + 1) % 1);
    s.e.copy(back).addScaledVector(UP, 1.5 + rig.boost * 0.8);
    s.l.copy(s.q).addScaledVector(UP, 0.35);

    /* at a turn the camera lifts and swings wide, like a crane at the corner */
    const d = s.dwell;
    if (d > 0.001) {
      const crane = s.p.clone().addScaledVector(s.side, 7.5).addScaledVector(UP, 6.5).addScaledVector(tan, -5);
      s.e.lerp(crane, d);
      s.l.lerp(s.p.clone().addScaledVector(tan, 2), d);
    }
    /* the last shot rises over the whole circuit */
    const c = s.crane;
    if (c > 0.001) {
      const asp = (camera as THREE.PerspectiveCamera).aspect || 1.6;
      const h = Math.max(70, 128 / Math.min(asp, 1.8));
      const top = new THREE.Vector3(0, h, h * 0.42);
      s.e.lerp(top, c);
      s.l.lerp(new THREE.Vector3(0, 0, -2), c);
    }

    if (s.first || rig.reduced) {
      s.eye.copy(s.e);
      s.look.copy(s.l);
      s.first = false;
    } else {
      const kk = 1 - Math.exp(-dt * 6);
      s.eye.lerp(s.e, kk);
      s.look.lerp(s.l, kk);
    }
    camera.position.copy(s.eye);
    camera.lookAt(s.look);
    const cam = camera as THREE.PerspectiveCamera;
    const fov = 52 + rig.boost * 10 + Math.min(rig.speed, 340) / 340 * 8 * (1 - d) * (1 - c);
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov += (fov - cam.fov) * 0.1;
      cam.updateProjectionMatrix();
    }
    if (scene.fog instanceof THREE.FogExp2) scene.fog.density = 0.0085 * (1 - c * 0.75);
    rig.boost *= Math.exp(-dt * 3);
  });
  return null;
}

function Sky() {
  return (
    <mesh scale={400}>
      <sphereGeometry args={[1, 32, 16]} />
      <shaderMaterial args={[skyShader]} side={THREE.BackSide} depthWrite={false} />
    </mesh>
  );
}

function Ground() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
      <planeGeometry args={[600, 600]} />
      <shaderMaterial args={[gridShader]} transparent depthWrite={false} />
    </mesh>
  );
}

function Pause() {
  const { setFrameloop } = useThree();
  useEffect(() => {
    const f = () => setFrameloop(document.hidden ? "never" : "always");
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [setFrameloop]);
  return null;
}

export default function Scene() {
  return (
    <Canvas
      className="world"
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
      camera={{ fov: 52, near: 0.1, far: 1200, position: [0, 40, 60] }}
      onCreated={({ gl, scene }) => {
        gl.setClearColor("#05070d");
        scene.fog = new THREE.FogExp2("#0a0a18", 0.0085);
      }}
      aria-hidden
    >
      <Sky />
      <Ground />
      <City />
      <Track />
      <Rig />
      <Pause />
    </Canvas>
  );
}
