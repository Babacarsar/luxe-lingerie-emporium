import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AdaptiveDpr, StudioEnvironment } from './sceneUtils';
import type { SceneProps } from './Scene3DSlot';

const damp = THREE.MathUtils.damp;

// Couleurs des perles de cristal des photos Bin Bin.
const PALETTE = [
  '#d7263d', // rouge
  '#f2b84b', // ambre
  '#2f4bc6', // cobalt
  '#f6f1e7', // cristal
  '#2bb3c0', // turquoise
  '#f39bb2', // rose
  '#2e8b57', // émeraude
  '#7d4c9e', // améthyste
  '#e9c9a1', // champagne
  '#141414', // jais
];

const STRANDS = [
  { radius: 2.15, y: 0.28, offset: 0 },
  { radius: 2.3, y: 0, offset: 3 },
  { radius: 2.45, y: -0.28, offset: 6 },
];
const BEAD_LEN = 0.118; // épaisseur d'une perle le long du fil
const SPACER_EVERY = 12;

/** Perle « rondelle » à facettes : sphère basse définition, ombrage plat. */
const makeBeadGeometry = () => {
  const g = new THREE.SphereGeometry(1, 10, 6).toNonIndexed();
  g.computeVertexNormals();
  return g;
};

function Strands({ drag, autoRotate }: { drag: React.MutableRefObject<DragState>; autoRotate: boolean }) {
  const group = useRef<THREE.Group>(null);
  const beads = useRef<THREE.InstancedMesh>(null);
  const spacers = useRef<THREE.InstancedMesh>(null);
  const rot = useRef(0);
  const target = useRef(0);

  const layout = useMemo(() => {
    const beadMats: THREE.Matrix4[] = [];
    const beadColors: THREE.Color[] = [];
    const spacerMats: THREE.Matrix4[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    STRANDS.forEach((s, si) => {
      const n = Math.round((Math.PI * 2 * s.radius) / BEAD_LEN);
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2;
        const wave = Math.sin(a * 3 + si) * 0.05;
        const p = new THREE.Vector3(Math.cos(a) * s.radius, s.y + wave, Math.sin(a) * s.radius);
        const tangent = new THREE.Vector3(-Math.sin(a), (Math.cos(a * 3 + si) * 0.15) / s.radius, Math.cos(a)).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(up, tangent);
        if (j % SPACER_EVERY === 0) {
          spacerMats.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(0.05, 0.045, 0.05)));
        } else {
          beadMats.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(0.082, 0.058, 0.082)));
          beadColors.push(new THREE.Color(PALETTE[(Math.floor(j / 6) + s.offset) % PALETTE.length]));
        }
      }
    });
    return { beadMats, beadColors, spacerMats };
  }, []);

  const resources = useMemo(
    () => ({
      beadGeo: makeBeadGeometry(),
      spacerGeo: new THREE.SphereGeometry(1, 20, 14),
      beadMat: new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.04,
        metalness: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        iridescence: 0.45,
        iridescenceIOR: 1.6,
        flatShading: true,
        envMapIntensity: 1.1,
      }),
      spacerMat: new THREE.MeshPhysicalMaterial({ color: '#d9a441', metalness: 1, roughness: 0.18, clearcoat: 0.5 }),
    }),
    [],
  );
  useEffect(
    () => () => {
      Object.values(resources).forEach((r) => r.dispose());
    },
    [resources],
  );

  useEffect(() => {
    const b = beads.current;
    const s = spacers.current;
    if (!b || !s) return;
    layout.beadMats.forEach((m, i) => {
      b.setMatrixAt(i, m);
      b.setColorAt(i, layout.beadColors[i]);
    });
    layout.spacerMats.forEach((m, i) => s.setMatrixAt(i, m));
    b.instanceMatrix.needsUpdate = true;
    if (b.instanceColor) b.instanceColor.needsUpdate = true;
    s.instanceMatrix.needsUpdate = true;
  }, [layout]);

  useFrame((state, dt) => {
    const d = drag.current;
    if (d.delta) {
      target.current += d.delta;
      d.delta = 0;
    }
    const idle = performance.now() - d.lastInput > 2000;
    if (autoRotate && idle && !d.active) target.current += dt * 0.25;
    rot.current = damp(rot.current, target.current, 6, dt);
    // Recul de la caméra sur écran étroit pour garder le collier entier.
    const aspect = state.size.width / Math.max(1, state.size.height);
    state.camera.position.z = Math.max(6.3, 8.4 / aspect);
    state.camera.lookAt(0, 0, 0);
    if (group.current) {
      group.current.rotation.y = rot.current;
      group.current.position.y = autoRotate ? Math.sin(state.clock.elapsedTime * 0.8) * 0.06 : 0;
    }
  });

  return (
    <group rotation={[0.42, 0, 0.08]}>
      <group ref={group}>
        <instancedMesh ref={beads} args={[resources.beadGeo, resources.beadMat, layout.beadMats.length]} />
        <instancedMesh ref={spacers} args={[resources.spacerGeo, resources.spacerMat, layout.spacerMats.length]} />
      </group>
    </group>
  );
}

/** Lumières qui tournent : elles font scintiller les facettes. */
function SparkleLights({ animate }: { animate: boolean }) {
  const a = useRef<THREE.PointLight>(null);
  const b = useRef<THREE.PointLight>(null);
  useFrame((state) => {
    const t = animate ? state.clock.elapsedTime : 0;
    a.current?.position.set(Math.cos(t * 0.7) * 4, 2.5, Math.sin(t * 0.7) * 4);
    b.current?.position.set(Math.cos(-t * 0.5 + 2) * 4, -1.5, Math.sin(-t * 0.5 + 2) * 4);
  });
  return (
    <>
      <pointLight ref={a} intensity={30} distance={14} color="#fff4dc" />
      <pointLight ref={b} intensity={20} distance={14} color="#ffb98a" />
    </>
  );
}

interface DragState {
  active: boolean;
  lastInput: number;
  delta: number;
}

export default function BeadsScene({ active, reducedMotion }: SceneProps) {
  const drag = useRef<DragState>({ active: false, lastInput: 0, delta: 0 });
  const wrap = useRef<HTMLDivElement>(null);
  const [grabbing, setGrabbing] = useState(false);

  useEffect(() => {
    let lastX = 0;
    const el = wrap.current;
    const onDown = (e: PointerEvent) => {
      lastX = e.clientX;
      drag.current.active = true;
      drag.current.lastInput = performance.now();
      setGrabbing(true);
    };
    const onMove = (e: PointerEvent) => {
      if (!drag.current.active) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      drag.current.delta += (dx * 3) / Math.max(320, el?.clientWidth ?? 800);
      drag.current.lastInput = performance.now();
    };
    const onUp = () => {
      drag.current.active = false;
      setGrabbing(false);
    };
    el?.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      el?.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  return (
    <div ref={wrap} className={`h-full w-full select-none ${grabbing ? 'cursor-grabbing' : 'cursor-grab'}`}>
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0.6, 7.2], fov: 38 }}
        gl={{ antialias: true, alpha: true }}
        frameloop={active ? 'always' : 'never'}
        style={{ touchAction: 'pan-y' }}
      >
        <StudioEnvironment intensity={1.2} />
        <ambientLight intensity={0.3} />
        <directionalLight position={[3, 5, 4]} intensity={1.4} />
        <SparkleLights animate={!reducedMotion} />
        <Strands drag={drag} autoRotate={!reducedMotion} />
        <AdaptiveDpr />
      </Canvas>
    </div>
  );
}
