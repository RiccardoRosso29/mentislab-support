// richiesta di render separata dalla scena 3D: chi la usa non deve caricare three.js

export type RenderRequest = { width?: number; onDone: (dataUrl: string) => void };
export const RENDER_EVENT = 'cista-render';

/** richiede un render di qualità alla scena 3D aperta */
export function requestRender(width?: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Nessuna vista 3D aperta')), 15000);
    dispatchEvent(
      new CustomEvent<RenderRequest>(RENDER_EVENT, {
        detail: {
          width,
          onDone: (u) => {
            clearTimeout(t);
            resolve(u);
          },
        },
      }),
    );
  });
}
