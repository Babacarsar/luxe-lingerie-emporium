import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AdaptiveDpr, StudioEnvironment, getDotTexture } from './sceneUtils';
import type { SceneProps } from './Scene3DSlot';

const damp = THREE.MathUtils.damp;

/** Position de la souris sur toute la fenêtre (le texte du hero est au-dessus du canvas). */
const usePointer = () => {
  const p = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      p.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      p.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);
  return p;
};

interface RibbonProps {
  color: string;
  sheenColor: string;
  width: number;
  length: number;
  y: number;
  z: number;
  tilt: number;
  amp: number;
  speed: number;
  phase: number;
  animate: boolean;
}

const SEG = 240;

/** Ruban de satin : une bande déformée à chaque image (ondulation + torsion). */
function Ribbon({ color, sheenColor, width, length, y, z, tilt, amp, speed, phase, animate }: RibbonProps) {
  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1, SEG, 1), []);
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.3,
        metalness: 0.2,
        sheen: 1,
        sheenColor: new THREE.Color(sheenColor),
        sheenRoughness: 0.3,
        clearcoat: 0.6,
        clearcoatRoughness: 0.2,
        side: THREE.DoubleSide,
      }),
    [color, sheenColor],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((state) => {
    const t = animate ? state.clock.elapsedTime * speed : 0;
    const pos = geometry.attributes.position;
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG;
      const a = u * Math.PI * 2;
      const x = (u - 0.5) * length;
      const cy = Math.sin(a * 1.2 + t + phase) * amp + Math.sin(a * 0.55 - t * 0.7 + phase) * amp * 0.6;
      const cz = Math.cos(a * 0.85 + t * 0.8 + phase) * amp * 1.1 + z;
      const twist = Math.sin(a * 0.75 + t * 0.6 + phase) * 1.4 + u * 1.6;
      const w = (width / 2) * (0.75 + 0.25 * Math.sin(a * 2 + t));
      const wy = Math.cos(twist) * w;
      const wz = Math.sin(twist) * w;
      pos.setXYZ(i, x, y + cy + wy, cz + wz);
      pos.setXYZ(i + SEG + 1, x, y + cy - wy, cz - wz);
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  });

  return <mesh geometry={geometry} material={material} rotation={[0, 0, tilt]} frustumCulled={false} />;
}

function GoldDust({ count, animate }: { count: number; animate: boolean }) {
  const { geometry, speeds } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 9;
      pos[i * 3 + 2] = -4 + Math.random() * 6;
      speeds[i] = 0.05 + Math.random() * 0.18;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geometry: g, speeds };
  }, [count]);
  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        size: 0.05,
        map: getDotTexture(),
        color: '#e3ae55',
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useFrame((state, dt) => {
    if (!animate) return;
    const arr = geometry.attributes.position.array as Float32Array;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      arr[k + 1] += speeds[i] * dt;
      arr[k] += Math.sin(t * 0.3 + i) * 0.0012;
      if (arr[k + 1] > 4.6) arr[k + 1] = -4.6;
    }
    geometry.attributes.position.needsUpdate = true;
  });
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

function Rig({ animate }: { animate: boolean }) {
  const group = useRef<THREE.Group>(null);
  const pointer = usePointer();
  useFrame((state, dt) => {
    if (!group.current || !animate) return;
    group.current.rotation.y = damp(group.current.rotation.y, pointer.current.x * 0.18, 2, dt);
    group.current.rotation.x = damp(group.current.rotation.x, -pointer.current.y * 0.1, 2, dt);
    // Sur écran étroit, on rapproche les rubans du centre pour qu'ils restent visibles.
    const narrow = state.size.width < 768;
    group.current.scale.setScalar(narrow ? 0.7 : 1);
  });
  return (
    <group ref={group}>
      <Ribbon
        color="#c8923a"
        sheenColor="#ffe2a0"
        width={0.3}
        length={18}
        y={2.45}
        z={-1.2}
        tilt={-0.05}
        amp={0.3}
        speed={0.32}
        phase={0}
        animate={animate}
      />
      <Ribbon
        color="#9c4b3a"
        sheenColor="#f0a98c"
        width={0.26}
        length={18}
        y={-2.6}
        z={-1.0}
        tilt={0.1}
        amp={0.28}
        speed={0.27}
        phase={2.1}
        animate={animate}
      />
    </group>
  );
}

export default function SilkHeroScene({ active, reducedMotion }: SceneProps) {
  const animate = !reducedMotion;
  const small = typeof window !== 'undefined' && window.innerWidth < 768;
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 8], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      frameloop={!animate ? 'demand' : active ? 'always' : 'never'}
      style={{ pointerEvents: 'none' }}
    >
      <StudioEnvironment intensity={0.9} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[2, 4, 5]} intensity={1.6} color="#fff0d6" />
      <pointLight position={[-5, 1, 3]} intensity={18} distance={25} color="#ffb36b" />
      <Rig animate={animate} />
      <GoldDust count={small ? 140 : 320} animate={animate} />
      <AdaptiveDpr />
    </Canvas>
  );
}
