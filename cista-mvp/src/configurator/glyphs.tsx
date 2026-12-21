/** disegni delle forme (braccioli, piedini, ante…): stesso tratto, visti di fronte */
const G: Record<string, JSX.Element> = {
  // braccioli: seduta a destra, bracciolo a sinistra in evidenza
  'arm:square': <path d="M8 9.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2V30H8z" />,
  'arm:slim': <path d="M11 9a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 18 9v21h-7z" />,
  'arm:round': <path d="M9 30V18.5a7 7 0 1 1 12 0V30z" />,
  'legs:taper': <path d="M13 20h6l-2 12h-2zM37 20h6l-2 12h-2z" />,
  'legs:metal': <path d="M11 20h2.4v9.6h29.2V20H45v12H11z" />,
  'legs:block': <path d="M11 20h8v10h-8zM37 20h8v10h-8z" />,
  'legs:hidden': <path d="M8 30h40v2H8z" />,
  'handle:groove': <path d="M9 19h38v2.4H9z" />,
  'handle:knob': <path d="M28 10.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM28 24a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" />,
  'handle:bar': <path d="M19 12h18v2.6H19zM19 25.6h18v2.6H19z" />,
  'handle:none': <path d="" />,
  'head:upholstered': <path d="M9 11a4 4 0 0 1 4-4h30a4 4 0 0 1 4 4v14H9z" />,
  'head:panel': <path d="M9 8h38v17H9z" />,
  'head:slats': <path d="M9 7h2.6v18H9zM44.400 7H47v18h-2.600zM12 8h32v2.500H12zM15 11h2v14h-2zM20.500 11h2v14h-2zM26 11h2v14h-2zM31.500 11h2v14h-2zM37 11h2v14h-2z" />,
  'doorStyle:slats': <path d="M12 8h1.800v24H12zM16 8h1.800v24H16zM20 8h1.800v24H20zM24 8h1.800v24H24zM30.200 8H32v24h-1.800zM34.200 8H36v24h-1.800zM38.200 8H40v24h-1.800zM42.200 8H44v24h-1.800z" />,
  'doorStyle:plain': <path d="M24 17h1.800v8H24zM30.200 17H32v8h-1.800z" />,
};
const LINE: Record<string, string> = {
  arm: 'M21 19h26a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H21M21 30h28',
  legs: 'M8 8h40v12H8zM28 8v6',
  handle: 'M8 7h40v26H8zM8 20h40',
  head: 'M7 25h42v5H7zM10 30v3M46 30v3',
  doorStyle: 'M9 6h38v28H9zM28 6v28',
};

export default function Glyph({ k, v }: { k: string; v: string }) {
  const g = G[`${k}:${v}`];
  if (!g) return null;
  return (
    <svg viewBox="0 0 56 40" className="cfg-glyph" aria-hidden="true">
      <path d={LINE[k]} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" opacity=".45" />
      <g fill="currentColor">{g}</g>
    </svg>
  );
}
