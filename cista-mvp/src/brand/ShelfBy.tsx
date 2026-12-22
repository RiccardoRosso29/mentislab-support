import { useState } from 'react';

export type By = 'type' | 'room';
const KEY = 'cista:catalog-by';
/** come si sfoglia il catalogo: per tipo di mobile o per stanza. L'app ricorda l'ultima scelta */
export function useBy(): [By, (b: By) => void] {
  const [by, set] = useState<By>(() => {
    try {
      return localStorage.getItem(KEY) === 'room' ? 'room' : 'type';
    } catch {
      return 'type';
    }
  });
  return [
    by,
    (b) => {
      set(b);
      try {
        localStorage.setItem(KEY, b);
      } catch {
        /* navigazione privata: vale finché l'app è aperta */
      }
    },
  ];
}
export const BySwitch = ({ by, onChange }: { by: By; onChange: (b: By) => void }) => (
  <div className="seg m-seg by-seg" role="group" aria-label="Sfoglia il catalogo">
    <button aria-pressed={by === 'type'} onClick={() => onChange('type')} data-testid="by-type">
      Per tipo
    </button>
    <button aria-pressed={by === 'room'} onClick={() => onChange('room')} data-testid="by-room">
      Per stanza
    </button>
  </div>
);
