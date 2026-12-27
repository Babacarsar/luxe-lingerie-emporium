import { useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Carte qui s'incline en 3D sous la souris (inactive au doigt et si les animations sont réduites). */
const TiltCard = ({ children, className, max = 12 }: { children: ReactNode; className?: string; max?: number }) => {
  const ref = useRef<HTMLDivElement>(null);
  const raf = useRef(0);

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      el.style.setProperty('--rx', `${(0.5 - py) * max}deg`);
      el.style.setProperty('--ry', `${(px - 0.5) * max}deg`);
      el.style.setProperty('--gx', `${px * 100}%`);
      el.style.setProperty('--gy', `${py * 100}%`);
    });
  };

  const onLeave = () => {
    cancelAnimationFrame(raf.current);
    ref.current?.style.setProperty('--rx', '0deg');
    ref.current?.style.setProperty('--ry', '0deg');
  };

  return (
    <div className="[perspective:1000px]">
      <div ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className={cn('tilt-card relative', className)}>
        {children}
        <div aria-hidden className="tilt-glare" />
      </div>
    </div>
  );
};

export default TiltCard;
