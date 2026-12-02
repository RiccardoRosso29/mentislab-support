import { useEffect } from 'react';

/** mostra il render: salvalo nel telefono (condividi → Salva immagine) o scaricalo */
export function RenderDialog({ src, name, onClose }: { src: string; name: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  const file = `cista-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.jpg`;
  const canShare = typeof navigator !== 'undefined' && 'canShare' in navigator;
  return (
    <div className="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide render-modal" role="dialog" aria-label="Render" data-testid="render-dialog">
        <img src={src} alt={`Render di ${name}`} />
        <p className="note">Sul telefono: tieni premuta l’immagine e scegli «Salva in Foto».</p>
        <div className="row">
          {canShare && (
            <button
              className="btn primary"
              onClick={async () => {
                try {
                  const blob = await (await fetch(src)).blob();
                  const f = new File([blob], file, { type: 'image/jpeg' });
                  if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: name });
                } catch {
                  /* condivisione annullata */
                }
              }}
            >
              Condividi o salva
            </button>
          )}
          <a className="btn" href={src} download={file}>
            Scarica
          </a>
          <button className="btn" onClick={onClose}>
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
