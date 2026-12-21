import { useEffect, useMemo, useRef, useState } from 'react';
import { newItem } from '../model/furniture';
import { genericModel } from '../model3d/generic';
import { productShot } from '../model3d/thumbs';
import { FurniturePic } from './FurnitureIcons';

/** foto del nostro modello 3D per una voce del catalogo; finché non è pronta (o se il tipo non ce l'ha) c'è il disegno */
export function KindShot({ type, size = 56, className }: { type: string; size?: number; className?: string }) {
  const m = useMemo(() => genericModel(newItem(type, 0, 0)), [type]);
  const [src, setSrc] = useState<string | null>(null);
  const [seen, setSeen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!m || seen) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return setSeen(true);
    const io = new IntersectionObserver((es) => es.some((x) => x.isIntersecting) && setSeen(true), { rootMargin: '120px' });
    io.observe(el);
    return () => io.disconnect();
  }, [m, seen]);
  useEffect(() => {
    if (!m || !seen) return;
    let alive = true;
    productShot(`kind:${type}`, m.spec, m.dims, { type })
      .then((u) => alive && setSrc(u))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [m, seen, type]);
  return (
    <span ref={ref} className={`kshot ${className ?? ''}`} style={{ '--ks': `${size}px` } as React.CSSProperties} aria-hidden="true">
      {src ? <img src={src} alt="" /> : <FurniturePic type={type} size={Math.round(size * 0.8)} />}
    </span>
  );
}
