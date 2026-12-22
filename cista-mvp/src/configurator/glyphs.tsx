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
  'legs:plinth': <path d="M11 20h34v8H11z" />,
  'legs:pedestal': <path d="M26 20h4v9h8v3H18v-3h8z" />,
  'legs:trestle': <path d="M14 20h2.500l5 12H19l-3.700-9-3.700 9H9zM40 20h2.500l5 12H45l-3.700-9-3.700 9H35z" />,
  'legs:panel': <path d="M9 20h4v12H9zM43 20h4v12h-4z" />,
  'head:soft': <path d="M9 10a3 3 0 0 1 3-3h15v18H9zM29 7h15a3 3 0 0 1 3 3v15H29z" />,
  'head:none': <path d="" />,
  'doorStyle:shaker': <path d="M12 9h13v22H12zm3 3v16h7V12zM31 9h13v22H31zm3 3v16h7V12z" fillRule="evenodd" />,
  'doorStyle:rattan': <path d="M13 11l11 11M13 16l11 11M13 21l8 8M17 11l7 7M24 11L13 22M24 16L13 27M24 21l-8 8M20 11l-7 7M32 11l11 11M32 16l11 11M32 21l8 8M36 11l7 7M43 11L32 22M43 16L32 27M43 21l-8 8M39 11l-7 7" stroke="currentColor" strokeWidth="1" />,
  'doorStyle:mirror': <path d="M12 26L24 10v5L12 31zM31 26L43 10v5L31 31zM12 18l6-8h3l-9 12zM31 18l6-8h3l-9 12z" opacity=".5" />,
  'shape:rect': <path d="M8 10h40v20H8z" />,
  'shape:soft': <path d="M15 10h26a7 7 0 0 1 7 7v6a7 7 0 0 1-7 7H15a7 7 0 0 1-7-7v-6a7 7 0 0 1 7-7z" />,
  'shape:round': <circle cx="28" cy="20" r="12" />,
  'edge:square': <path d="M8 15h40v9H8z" />,
  'edge:round': <path d="M12.500 15h31a4.500 4.500 0 0 1 0 9h-31a4.500 4.500 0 0 1 0-9z" />,
  'edge:thin': <path d="M8 15h40l-6 9H14z" />,
  'pedestal:none': <path d="M9 13h2v18H9zM45 13h2v18h-2z" />,
  'pedestal:left': <path d="M9 13h13v18H9zM45 13h2v18h-2z" />,
  'pedestal:right': <path d="M9 13h2v18H9zM34 13h13v18H34z" />,
  'pedestal:both': <path d="M9 13h12v18H9zM35 13h12v18H35z" />,
  'back:none': <path d="" />,
  'back:low': <path d="M19 12h18v6H19z" />,
  'back:soft': <path d="M20 5h16a2 2 0 0 1 2 2v14H18V7a2 2 0 0 1 2-2z" />,
  'back:curved': <path d="M17 5h22v5H17zM18.500 13h19v3h-19z" />,
  'back:slats': <path d="M17 5h22v2.500H17zM19 8h1.500v14H19zM23.800 8h1.500v14h-1.500zM28.200 8h1.500v14h-1.500zM32.800 8h1.500v14h-1.500zM36 8h1.500v14H36z" />,
  'back:cane': <path d="M19 6L33 20M23 6L37 20M27 6L37 16M31 6L37 12M37 6L23 20M33 6L19 20M29 6L19 16M25 6L19 12M18 5h20v16H18z" fill="none" stroke="currentColor" strokeWidth="1.2" />,
  'pad:soft': <path d="M14 10h28a5 5 0 0 1 0 10H14a5 5 0 0 1 0-10z" />,
  'pad:wood': <path d="M11 16h34v4H11z" />,
  'pad:cane': <path d="M11 14h34v6H11zM15 14l6 6M21 14l6 6M27 14l6 6M33 14l6 6M21 14l-6 6M27 14l-6 6M33 14l-6 6M39 14l-6 6" fill="none" stroke="currentColor" strokeWidth="1.2" />,
  'doorStyle:plain': <path d="M24 17h1.800v8H24zM30.200 17H32v8h-1.800z" />,
};
const LINE: Record<string, string> = {
  arm: 'M21 19h26a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H21M21 30h28',
  legs: 'M8 8h40v12H8zM28 8v6',
  handle: 'M8 7h40v26H8zM8 20h40',
  head: 'M7 25h42v5H7zM10 30v3M46 30v3',
  doorStyle: 'M9 6h38v28H9zM28 6v28',
  shape: '',
  edge: 'M12 24v9M44 24v9',
  pedestal: 'M6 9h44v4H6z',
  pad: 'M11 21h34M15 21l-2 12M41 21l2 12',
  back: 'M17 22h22v4H17zM19 26l-2 10M37 26l2 10M18.500 5v17M37.500 5v17',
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
