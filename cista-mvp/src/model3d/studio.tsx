import { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { texturesSettled } from './texlib';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildObject, disposeObject } from './three';
import type { ModelSpec } from './spec';
import type { Dims } from './build';
import { buildMeshObject, meshModelNow, meshRuleFor, onMeshModelReady } from './meshModels';
import type { Item } from '../model/types';

/** luce ambiente da «stanza bianca»: riflessi e ombre morbide credibili senza file HDR da scaricare */
export function StudioEnvironment({ intensity = 0.55 }: { intensity?: number }) {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = intensity;
    invalidate();
    return () => {
      scene.environment = null;
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene, intensity, invalidate]);
  return null;
}

/**
 * Mobile con un modello realistico scaricato (vedi meshModels): adattato alle misure, con i materiali del mobile.
 * Finché il modello non è caricato si vede quello parametrico.
 */
export function FurnitureObject({ type, spec, dims, tint }: { type: Item['type']; spec: ModelSpec; dims: Dims; tint?: string }) {
  const rule = meshRuleFor(type);
  const [, bump] = useState(0);
  const { invalidate } = useThree();
  useEffect(() => (rule ? onMeshModelReady(() => (bump((n) => n + 1), invalidate())) : undefined), [rule, invalidate]);
  const base = rule ? meshModelNow(rule.id) : null;
  const obj = useMemo(
    () => (rule && base ? buildMeshObject(base, rule, dims, spec.mats, tint) : null),
    [rule, base, dims.w, dims.d, dims.h, spec.mats.body, spec.mats.front, spec.mats.detail, tint], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => () => obj?.traverse((c) => (c as THREE.Mesh).isMesh && (c as THREE.Mesh).geometry.dispose()), [obj]);
  if (!obj) return <ProductObject spec={spec} dims={dims} tint={tint} />;
  return <primitive object={obj} />;
}

/** modello 3D di un prodotto reale, alle misure date */
export function ProductObject({ spec, dims, tint }: { spec: ModelSpec; dims: Dims; tint?: string }) {
  const obj = useMemo(() => buildObject(spec, dims, { tint }), [spec, dims.w, dims.d, dims.h, tint]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => disposeObject(obj), [obj]);
  return <primitive object={obj} />;
}

import { RENDER_EVENT, levelOf, type RenderRequest } from './renderRequest';
export { requestRender } from './renderRequest';

/**
 * Render di qualità: risoluzione più alta, ombre più fini e occlusione ambientale (GTAO) per i contatti
 * tra mobili, pareti e pavimento. Gira sulla stessa scena, così il render è esattamente quello che vedi.
 */
export function RenderCapture() {
  const { gl, scene, camera, size } = useThree();
  useEffect(() => {
    let alive = true;
    const on = (e: Event) => {
      const req = (e as CustomEvent<RenderRequest>).detail;
      req.onStart();
      const lv = levelOf(req.level);
      if (req.quality === 'photo') {
        const phone = Math.min(screen.width, screen.height) < 600;
        // la scena si «fotografa» adesso: poi si può continuare a lavorare mentre il render calcola
        // prima che arrivino le texture fotografiche (al massimo qualche secondo), poi la scena si congela
        const snap = Promise.all([import('./pathtrace'), Promise.race([texturesSettled(), new Promise((r) => setTimeout(r, 6000))])]).then(([m]) => {
          let cam = camera;
          if (req.shot) {
            // foto della stanza: una fotocamera vera, ad altezza d'occhi, con le verticali dritte
            const c = new THREE.PerspectiveCamera(req.shot.fov, req.shot.aspect, 0.05, 200);
            c.position.set(...req.shot.pos);
            c.lookAt(...req.shot.target);
            c.updateMatrixWorld(true);
            cam = c;
          }
          const src = m.snapshotScene(scene, cam, { sealed: !!req.shot });
          const sun = req.shot?.sun;
          if (sun && scene.userData.sky !== 'night') {
            // il sole si gira per entrare dalla finestra inquadrata
            const tgt = new THREE.Vector3(...req.shot!.target);
            src.scene.traverse((o) => {
              const l = o as THREE.DirectionalLight;
              if (!l.isDirectionalLight) return;
              l.position.copy(tgt).addScaledVector(new THREE.Vector3(...sun), 25);
              l.target.position.copy(tgt);
              l.target.updateMatrixWorld(true);
              l.intensity = 3.4;
              l.updateMatrixWorld(true);
            });
          }
          req.onCaptured?.();
          return { m, src };
        });
        snap
          .then(({ m, src }) =>
            m.pathTrace(src, {
              // il livello scelto: Bozza 1280×720, HD 1920×1080, 4K 3840×2160 (stessi pixel, con le proporzioni della vista)
              maxPixels: lv.w * lv.h,
              aspect: req.shot?.aspect ?? size.width / Math.max(1, size.height),
              photo: !!req.shot,
              // con il filtro guidato bastano meno campioni: il render arriva prima
              samples: phone ? Math.round(lv.samples * 0.7) : lv.samples,
              maxMs: lv.maxMs,
              // il telefono calcola al massimo ~1 milione di pixel per volta: HD e 4K si fanno a tasselli
              tilePixels: phone ? 1.0e6 : 2.6e6,
              onProgress: req.onProgress,
              signal: req.signal,
              // solo per le prove automatiche (GPU emulata): meno campioni
              ...(window as unknown as { __cistaPT?: object }).__cistaPT,
            }),
          )
          .then(
            (blob) => req.onDone(blob, 'photo'),
            (err) => {
              req.onCaptured?.();
              if (req.signal?.aborted) return req.onError(err);
              // GPU senza i requisiti o memoria esaurita: si ripiega sul render veloce, che non fallisce
              console.warn('path tracing non disponibile', err);
              fast(req);
            },
          );
        return;
      }
      fast(req);
    };
    const fast = (req: RenderRequest) => {
      req.onCaptured?.();
      // la vista 3D è stata chiusa nel frattempo: niente render veloce possibile
      if (!alive) return req.onError(new Error('vista 3D chiusa: riprova dal 3D'));
      const prevPR = gl.getPixelRatio();
      // quote, selezioni e linee d'aiuto non vanno nel render
      const hidden: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if ((o.userData.overlay || (o as THREE.LineSegments).isLineSegments || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite) && o.visible) hidden.push(o);
      });
      hidden.forEach((o) => (o.visible = false));
      const phone = Math.min(screen.width, screen.height) < 600;
      const lvl = levelOf(req.level);
      // render veloce (di riserva): sul telefono non oltre ~2,5 milioni di pixel, che la memoria regge
      const maxPx = Math.min(lvl.w * lvl.h, phone ? 2.5e6 : 8.3e6);
      const pr = Math.sqrt(maxPx / Math.max(1, size.width * size.height));
      const lights: THREE.DirectionalLight[] = [];
      scene.traverse((o) => {
        if ((o as THREE.DirectionalLight).isDirectionalLight && o.castShadow) lights.push(o as THREE.DirectionalLight);
      });
      const prevMaps = lights.map((l) => l.shadow.mapSize.clone());
      for (const l of lights) {
        l.shadow.mapSize.set(phone ? 2048 : 4096, phone ? 2048 : 4096);
        l.shadow.radius = 4;
        l.shadow.map?.dispose();
        l.shadow.map = null as unknown as THREE.WebGLRenderTarget;
      }
      gl.setPixelRatio(pr);
      gl.setSize(size.width, size.height, false);
      const w = Math.round(size.width * pr);
      const h = Math.round(size.height * pr);
      const composer = new EffectComposer(gl);
      composer.setPixelRatio(1);
      composer.setSize(w, h);
      composer.addPass(new RenderPass(scene, camera));
      const ao = new GTAOPass(scene, camera, w, h);
      ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1, scale: 1.2, samples: 16 });
      ao.blendIntensity = 0.9;
      composer.addPass(ao);
      composer.addPass(new OutputPass());
      composer.render();
      const restore = () => {
        composer.dispose();
        ao.dispose();
        lights.forEach((l, i) => {
          l.shadow.mapSize.copy(prevMaps[i]);
          l.shadow.map?.dispose();
          l.shadow.map = null as unknown as THREE.WebGLRenderTarget;
        });
        gl.setPixelRatio(prevPR);
        gl.setSize(size.width, size.height, false);
        hidden.forEach((o) => (o.visible = true));
        gl.render(scene, camera);
      };
      gl.domElement.toBlob(
        (b) => {
          restore();
          if (b) req.onDone(b, 'fast');
          else req.onError(new Error('render non riuscito'));
        },
        'image/jpeg',
        0.92,
      );
    };
    addEventListener(RENDER_EVENT, on);
    return () => {
      alive = false;
      removeEventListener(RENDER_EVENT, on);
    };
  }, [gl, scene, camera, size]);
  return null;
}
