import { Suspense, useCallback, useEffect, useState, type ComponentType } from 'react';
import { hasWebGL, useInView, usePrefersReducedMotion } from '@/hooks/use3DSupport';

export interface SceneProps {
  /** Faux quand la scène est hors écran : le rendu est alors suspendu. */
  active: boolean;
  reducedMotion: boolean;
}

interface Props {
  /** Scène chargée à la demande (React.lazy), pour ne pas alourdir le premier affichage. */
  component: ComponentType<SceneProps>;
  className?: string;
  /** Distance avant l'écran à laquelle on commence à charger la scène. */
  mountMargin?: string;
}

/**
 * Emplacement d'une scène 3D : ne charge le code 3D qu'à l'approche,
 * coupe le rendu hors écran, et n'affiche rien si le navigateur n'a pas WebGL.
 */
const Scene3DSlot = ({ component: Scene, className, mountMargin = '400px' }: Props) => {
  const reduced = usePrefersReducedMotion();
  const [webgl] = useState(() => hasWebGL());
  const [setNear, near] = useInView<HTMLDivElement>(mountMargin);
  const [setVisible, visible] = useInView<HTMLDivElement>('0px');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (near) setMounted(true);
  }, [near]);

  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      setNear(el);
      setVisible(el);
    },
    [setNear, setVisible],
  );

  if (!webgl) return null;
  return (
    <div ref={ref} className={className} aria-hidden>
      {mounted && (
        <Suspense fallback={null}>
          <Scene active={visible} reducedMotion={reduced} />
        </Suspense>
      )}
    </div>
  );
};

export default Scene3DSlot;
