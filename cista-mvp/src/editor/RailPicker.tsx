import { useStore } from '../model/store';
import type { RailKind } from '../model/types';
import { RAIL, railsOf, roomOfRail, setRail } from '../model/outdoor';

/** sceglie ringhiera, parapetto in muratura o vetro per tutto il bordo di un terrazzo */
export default function RailPicker({ wallId, roomId }: { wallId?: string; roomId?: string }) {
  const project = useStore((s) => s.project);
  const { apply } = useStore.getState();
  const wall = wallId ? project.walls.find((w) => w.id === wallId) : undefined;
  const room = roomId ? project.rooms.find((r) => r.id === roomId) : wall && roomOfRail(project, wall);
  const ids = room ? railsOf(project, room).map((w) => w.id) : wall ? [wall.id] : [];
  if (!ids.length) return null;
  const cur = project.walls.find((w) => w.id === ids[0])?.rail;
  return (
    <div className="m-swatches rail-pick" data-testid="rail-picker">
      {(Object.keys(RAIL) as RailKind[]).map((k) => (
        <button key={k} className="m-swatch" aria-pressed={cur === k} onClick={() => apply((p) => setRail(p, ids, k))} data-testid={`rail-${k}`}>
          <RailSwatch kind={k} />
          <b>{RAIL[k].label}</b>
          <span>{RAIL[k].hint}</span>
        </button>
      ))}
    </div>
  );
}

function RailSwatch({ kind }: { kind: RailKind }) {
  return (
    <svg viewBox="0 0 64 40" className="m-swatch-img" preserveAspectRatio="xMidYMid slice" width="100%" aria-hidden>
      <rect width="64" height="40" fill="#cfe3ee" />
      <rect y="32" width="64" height="8" fill="#b08458" />
      {kind === 'parapet' && (
        <>
          <rect x="4" y="12" width="56" height="20" fill="#e7e2d8" />
          <rect x="2" y="9" width="60" height="4" fill="#b9b2a6" />
        </>
      )}
      {kind === 'metal' && (
        <g stroke="#3c4044" strokeWidth="1.6">
          <path d="M3 10h58M3 29h58" strokeWidth="2.4" />
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={`M${5 + i * 5} 10v19`} />
          ))}
        </g>
      )}
      {kind === 'glass' && (
        <>
          <rect x="4" y="12" width="56" height="19" fill="#9fc6d6" opacity=".55" stroke="#7ea6b6" />
          <path d="M3 10h58" stroke="#8a8f94" strokeWidth="3" />
          <path d="M10 14l8 14M22 14l5 9" stroke="#fff" opacity=".7" />
        </>
      )}
    </svg>
  );
}
