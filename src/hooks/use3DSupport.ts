import { useEffect, useState } from 'react';

let cachedWebGL: boolean | null = null;

export const hasWebGL = () => {
  if (cachedWebGL !== null) return cachedWebGL;
  try {
    const canvas = document.createElement('canvas');
    cachedWebGL = !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    cachedWebGL = false;
  }
  return cachedWebGL;
};

export const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
};

/** Vrai tant que l'élément est (presque) visible : sert à couper le rendu 3D hors écran. */
export const useInView = <T extends Element>(rootMargin = '200px') => {
  const [node, setNode] = useState<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!node) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin });
    io.observe(node);
    return () => io.disconnect();
  }, [node, rootMargin]);
  return [setNode, inView] as const;
};
