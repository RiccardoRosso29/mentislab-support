// richiesta di render separata dalla scena 3D: chi la usa non deve caricare three.js
import type { Shot } from '../model/shots';

export type RenderQuality = 'fast' | 'photo';

/** livello di dettaglio scelto da chi fa il render: più pixel e più campioni, più attesa */
export type RenderLevel = 'draft' | 'hd' | '4k';
export const RENDER_LEVELS: { id: RenderLevel; label: string; hint: string; w: number; h: number; samples: number; maxMs: number; eta: [string, string] }[] = [
  { id: 'draft', label: 'Bozza', hint: 'Anteprima', w: 1280, h: 720, samples: 64, maxMs: 45000, eta: ['~20 s', '~40 s'] },
  { id: 'hd', label: 'HD', hint: 'Da condividere', w: 1920, h: 1080, samples: 220, maxMs: 160000, eta: ['~1 min', '~2 min'] },
  { id: '4k', label: '4K', hint: 'Da stampare', w: 3840, h: 2160, samples: 400, maxMs: 480000, eta: ['~4 min', '~7 min'] },
];
export const levelOf = (id?: RenderLevel) => RENDER_LEVELS.find((l) => l.id === id) ?? RENDER_LEVELS[1];
/** stima dell'attesa: il telefono calcola più piano */
export const etaOf = (id: RenderLevel) => levelOf(id).eta[Math.min(screen.width, screen.height) < 600 ? 1 : 0];
export type RenderRequest = {
  quality: RenderQuality;
  level: RenderLevel;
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
export function requestRender(opts: { quality?: RenderQuality; level?: RenderLevel; onProgress?: (f: number) => void; signal?: AbortSignal; shot?: Shot; onCaptured?: () => void } = {}): Promise<{ blob: Blob; quality: RenderQuality }> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Nessuna vista 3D aperta')), 4000);
    dispatchEvent(
      new CustomEvent<RenderRequest>(RENDER_EVENT, {
        detail: {
          // i test automatici (GPU emulata) possono chiedere il render veloce
          quality: opts.quality ?? (window as unknown as { __cistaRenderQuality?: RenderQuality }).__cistaRenderQuality ?? 'photo',
          level: opts.level ?? 'hd',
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
