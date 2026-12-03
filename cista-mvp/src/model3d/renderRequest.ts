// richiesta di render separata dalla scena 3D: chi la usa non deve caricare three.js
import type { Shot } from '../model/shots';

export type RenderQuality = 'fast' | 'photo';
export type RenderRequest = {
  quality: RenderQuality;
  onStart: () => void;
  onProgress: (f: number) => void;
  /** quality: quella ottenuta davvero (se il path tracing non regge si ripiega su 'fast') */
  onDone: (img: Blob, quality: RenderQuality) => void;
  onError: (e: unknown) => void;
  signal?: AbortSignal;
  /** inquadratura diversa da quella a schermo (es. la foto della stanza ad altezza d'occhi) */
  shot?: Shot;
  /** la scena è stata «fotografata»: chi ha cambiato la vista per il render può rimetterla com'era */
  onCaptured?: () => void;
};
export const RENDER_EVENT = 'cista-render';

/**
 * Chiede un render alla scena 3D aperta. Torna subito: il render lavora in background.
 * - 'photo': path tracing fotorealistico (da pochi secondi a un paio di minuti)
 * - 'fast': rasterizzazione con occlusione ambientale, immediata
 */
export function requestRender(opts: { quality?: RenderQuality; onProgress?: (f: number) => void; signal?: AbortSignal; shot?: Shot; onCaptured?: () => void } = {}): Promise<{ blob: Blob; quality: RenderQuality }> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Nessuna vista 3D aperta')), 4000);
    dispatchEvent(
      new CustomEvent<RenderRequest>(RENDER_EVENT, {
        detail: {
          // i test automatici (GPU emulata) possono chiedere il render veloce
          quality: opts.quality ?? (window as unknown as { __cistaRenderQuality?: RenderQuality }).__cistaRenderQuality ?? 'photo',
          signal: opts.signal,
          shot: opts.shot,
          onCaptured: opts.onCaptured,
          onStart: () => clearTimeout(t),
          onProgress: (f) => opts.onProgress?.(f),
          onDone: (blob, quality) => resolve({ blob, quality }),
          onError: (e) => {
            clearTimeout(t);
            reject(e);
          },
        },
      }),
    );
  });
}
