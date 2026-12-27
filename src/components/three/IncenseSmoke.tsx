import { useEffect, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { SceneProps } from './Scene3DSlot';

const N = 180;

/** Bouffée de fumée : plusieurs disques flous superposés, générée une seule fois. */
const makeSmokeTexture = () => {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const blob = (x: number, y: number, r: number, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };
  blob(size / 2, size / 2, size / 2, 0.5);
  for (let i = 0; i < 6; i++) {
    blob(
      size / 2 + (Math.random() - 0.5) * size * 0.3,
      size / 2 + (Math.random() - 0.5) * size * 0.3,
      size * (0.15 + Math.random() * 0.15),
      0.12,
    );
  }
  const tex = new THREE.CanvasTexture(c);
  return tex;
};

const vertexShader = /* glsl */ `
  attribute float aAge;
  attribute float aSeed;
  uniform float uScale;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = mix(0.9, 3.6, aAge) * (0.8 + aSeed * 0.4);
    gl_PointSize = size * uScale / -mv.z;
    vAlpha = smoothstep(0.0, 0.18, aAge) * (1.0 - smoothstep(0.55, 1.0, aAge));
    vSeed = aSeed;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    float a = vSeed * 6.2831;
    vec2 p = gl_PointCoord - 0.5;
    p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p + 0.5;
    float t = texture2D(uTex, p).a;
    gl_FragColor = vec4(uColor, t * vAlpha * uOpacity);
    #include <colorspace_fragment>
  }
`;

function Smoke({ animate }: { animate: boolean }) {
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);

  const sim = useMemo(() => {
    const pos = new Float32Array(N * 3);
    const age = new Float32Array(N);
    const seed = new Float32Array(N);
    const life = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      seed[i] = Math.random();
      life[i] = 6 + Math.random() * 4;
      age[i] = Math.random(); // démarrage déjà « en cours »
    }
    return { pos, age, seed, life };
  }, []);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(sim.pos, 3));
    g.setAttribute('aAge', new THREE.BufferAttribute(sim.age, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(sim.seed, 1));
    return g;
  }, [sim]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTex: { value: makeSmokeTexture() },
          uColor: { value: new THREE.Color('#e8d2b0') },
          uOpacity: { value: 0.2 },
          uScale: { value: 300 },
        },
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => {
    material.uniforms.uScale.value = size.height * dpr * 0.5;
  }, [material, size.height, dpr]);

  useEffect(
    () => () => {
      geometry.dispose();
      (material.uniforms.uTex.value as THREE.Texture).dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const step = animate ? Math.min(dt, 0.05) : 0;
    for (let i = 0; i < N; i++) {
      sim.age[i] += step / sim.life[i];
      if (sim.age[i] >= 1) sim.age[i] -= 1;
      const a = sim.age[i];
      const s = sim.seed[i];
      // Deux volutes, de part et d'autre du titre : elles montent, s'élargissent et ondulent.
      const k = i * 3;
      const side = i % 2 === 0 ? -1 : 1;
      const baseX = side * Math.min(3.3, state.viewport.width * 0.36);
      sim.pos[k] = baseX + Math.sin(t * 0.45 + s * 12 + a * 5) * (0.06 + a * 0.55) + (s - 0.5) * a * 0.7;
      sim.pos[k + 1] = -2.6 + a * 5.2;
      sim.pos[k + 2] = (s - 0.5) * 1.2;
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.aAge.needsUpdate = true;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

export default function IncenseSmoke({ active, reducedMotion }: SceneProps) {
  const animate = !reducedMotion;
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 6], fov: 45 }}
      gl={{ antialias: false, alpha: true }}
      frameloop={!animate ? 'demand' : active ? 'always' : 'never'}
      style={{ pointerEvents: 'none' }}
    >
      <Smoke animate={animate} />
    </Canvas>
  );
}
