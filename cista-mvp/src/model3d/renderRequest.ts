// richiesta di render separata dalla scena 3D: chi la usa non deve caricare three.js

export type RenderQuality = 'fast' | 'photo';
export type RenderRequest = {
  width?: number;
  quality: RenderQuality;
  onStart: () => void;
  onProgress: (f: number) => void;
  onDone: (dataUrl: string) => void;
  onError: (e: unknown) => void;
};
export const RENDER_EVENT = 'cista-render';

/**
 * Chiede un render alla scena 3D aperta.
 * - 'photo': path tracing fotorealistico (da pochi secondi a un minuto, con avanzamento)
 * - 'fast': rasterizzazione con occlusione ambientale, immediata
 */
export function requestRender(width?: number, opts: { quality?: RenderQuality; onProgress?: (f: number) => void } = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    let t = setTimeout(() => reject(new Error('Nessuna vista 3D aperta')), 4000);
    dispatchEvent(
      new CustomEvent<RenderRequest>(RENDER_EVENT, {
        detail: {
          width,
          // i test automatici (GPU emulata) possono chiedere il render veloce
          quality: opts.quality ?? (window as unknown as { __cistaRenderQuality?: RenderQuality }).__cistaRenderQuality ?? 'photo',
          onStart: () => {
            clearTimeout(t);
            t = setTimeout(() => reject(new Error('Il render ci sta mettendo troppo')), 180000);
          },
          onProgress: (f) => opts.onProgress?.(f),
          onDone: (u) => {
            clearTimeout(t);
            resolve(u);
          },
          onError: (e) => {
            clearTimeout(t);
            reject(e);
          },
        },
      }),
    );
  });
}
