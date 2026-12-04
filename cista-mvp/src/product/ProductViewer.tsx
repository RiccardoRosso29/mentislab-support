import { modelTrust } from '../model3d/spec';
import { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ProductObject, StudioEnvironment } from '../model3d/studio';
import { Orbit, Quotes, LAB_VIEWS, type LabView } from '../pages/ModelLab';
import { modelFor } from '../data/productModels';
import { productModel } from '../model3d/productLook';
import { validateSpec } from '../model3d/validate';
import type { Product } from '../model/types';

const M = 0.01;

/**
 * Il prodotto in 3D, grande e da girare col dito: il modello fedele se c'è,
 * altrimenti il modello del suo tipo di mobile costruito alle sue misure.
 */
export default function ProductViewer({ product }: { product: Product }) {
  const [view, setView] = useState<LabView>('3q');
  const [quotes, setQuotes] = useState(true);
  const dims = { w: product.w ?? 100, d: product.d ?? 50, h: product.h ?? 80 };
  const real = modelFor(product.id);
  const generic = useMemo(() => {
    if (real) return null;
    const g = productModel(product);
    return g && validateSpec(g.spec, g.dims).errors.length === 0 ? g : null;
  }, [product.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // ingombro vero del modello (il divano con chaise è profondo quanto la chaise, non quanto la seduta)
  const box = generic ? generic.dims : dims;
  return (
    <div className="pd-viewer" data-testid="pd-viewer">
      <Canvas shadows frameloop="demand" dpr={[1, 2]} camera={{ fov: 35, near: 0.05, far: 60 }}>
        <color attach="background" args={['#eef0f0']} />
        <StudioEnvironment intensity={0.6} />
        <hemisphereLight args={['#ffffff', '#b9b2a8', 0.35]} />
        <directionalLight position={[2.5, 4.5, 3.2]} intensity={1.7} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-bias={-0.0004} shadow-normalBias={0.02} />
        {real && <ProductObject spec={real.spec} dims={dims} />}
        {generic && (
          <ProductObject spec={generic.spec} dims={generic.dims} tint={generic.tint} />
        )}
        {!real && !generic && (
          <mesh position={[0, (dims.h / 2) * M, 0]} castShadow>
            <boxGeometry args={[dims.w * M, dims.h * M, dims.d * M]} />
            <meshStandardMaterial color="#d8d2c6" roughness={0.8} />
          </mesh>
        )}
        {quotes && <Quotes {...box} />}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[40, 40]} />
          <shadowMaterial opacity={0.22} />
        </mesh>
        <Orbit {...box} view={view} />
      </Canvas>
      <div className="pd-views">
        <div className="seg" role="group" aria-label="Inquadratura">
          {(Object.keys(LAB_VIEWS) as LabView[]).map((k) => (
            <button key={k} aria-pressed={view === k} onClick={() => setView(k)} data-testid={`pd-view-${k}`}>
              {LAB_VIEWS[k].label}
            </button>
          ))}
        </div>
        <button className="pd-q" aria-pressed={quotes} onClick={() => setQuotes(!quotes)}>
          Misure
        </button>
      </div>
      <span className="pd-badge">{real ? (modelTrust(real) === 'fedele' ? 'Modello 3D fedele' : 'Modello 3D dalle foto, da verificare') : generic?.shape ? `Forma della linea ${generic.shape.line}, colore della scheda, misure vere` : 'Modello indicativo: misure e colore veri'}</span>
    </div>
  );
}
