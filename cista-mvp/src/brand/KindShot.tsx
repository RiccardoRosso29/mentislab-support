import { useEffect, useMemo, useRef, useState } from 'react';
import { newItem } from '../model/furniture';
import type { FurnitureConfig, Item } from '../model/types';
import { craftOf } from '../model3d/craft';
import { genericModel } from '../model3d/generic';
import { productShot } from '../model3d/thumbs';
import { FurniturePic, hasPic } from './FurnitureIcons';

type Props = { type: string; size?: number; className?: string; /** modulo pronto: il suo nome e le sue misure */ id?: string; patch?: Partial<Item> };

/** foto del nostro modello 3D; finché non è pronta (o se il tipo non ce l'ha) c'è il disegno */
function Shot({ type, size = 56, className, id, patch, x }: Props & { x?: FurnitureConfig['x'] }) {
  const key = x ? `kind:${type}:${JSON.stringify(x)}` : `kind:${id ?? type}`;
  const m = useMemo(() => genericModel({ ...newItem(type as Item['type'], 0, 0), ...patch, ...(x ? { config: { x } } : {}) }), [key]); // eslint-disable-line react-hooks/exhaustive-deps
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
    productShot(key, m.spec, m.dims, { type: type as Item['type'] })
      .then((u) => alive && setSrc(u))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [m, seen, key, type]);
  return (
    <span ref={ref} className={`kshot ${className ?? ''}`} style={{ '--ks': `${size}px` } as React.CSSProperties} aria-hidden="true">
      {src ? <img src={src} alt="" /> : hasPic(type) && <FurniturePic type={type} size={Math.round(size * 0.8)} />}
    </span>
  );
}

/** foto di una voce del catalogo */
export const KindShot = (p: Props) => <Shot {...p} />;

/** foto del modello di partenza con una sola opzione cambiata; se l'opzione dipende da altre scelte, porta con sé anche quelle */
export function OptionShot({ type, opts, k, v }: { type: string; opts?: FurnitureConfig['x']; k: string; v: string }) {
  const defs = craftOf(type)?.opts ?? [];
  const base = defs.find((d) => d.k === k)?.when ? Object.fromEntries(Object.entries(opts ?? {}).filter(([q]) => defs.some((d) => d.k === q && 'of' in d))) : {};
  return <Shot type={type} size={64} x={{ ...base, [k]: v }} />;
}
