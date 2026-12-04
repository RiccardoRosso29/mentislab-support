import { useStore } from '../model/store';
import type { RailKind } from '../model/types';
import { FENCE_KINDS, fenceChain, RAIL, RAIL_KINDS, railsOf, roomOfRail, setRail } from '../model/outdoor';

/** sceglie ringhiera, parapetto in muratura o vetro per tutto il bordo di un terrazzo */
export default function RailPicker({ wallId, roomId }: { wallId?: string; roomId?: string }) {
  const project = useStore((s) => s.project);
  const { apply } = useStore.getState();
  const wall = wallId ? project.walls.find((w) => w.id === wallId) : undefined;
  const room0 = roomId ? project.rooms.find((r) => r.id === roomId) : wall && roomOfRail(project, wall);
  const fence = room0?.outdoor === 'garden' || (!!wall && (!room0 || !!(wall.rail && RAIL[wall.rail].fence)));
  // una recinzione cambia tutta insieme lungo la sua catena; un terrazzo su tutto il bordo
  const room = fence && wall ? undefined : room0;
  const ids = room ? railsOf(project, room).map((w) => w.id) : wall ? fenceChain(project, wall).map((w) => w.id) : [];
  if (!ids.length) return null;
  const cur = project.walls.find((w) => w.id === ids[0])?.rail;
  const kinds = fence ? FENCE_KINDS : RAIL_KINDS;
  return (
    <div className="m-swatches rail-pick" data-testid="rail-picker">
      {kinds.map((k) => (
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
      {kind === 'wood' && (
        <g>
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x="2" y={6 + i * 4.3} width="60" height="3.4" fill={i % 2 ? '#8a5a35' : '#9b6a42'} />
          ))}
          <rect x="6" y="4" width="3" height="28" fill="#5d3d24" />
          <rect x="55" y="4" width="3" height="28" fill="#5d3d24" />
        </g>
      )}
      {kind === 'hedge' && (
        <g>
          <path d="M0 32V14c4-5 8-3 11-6 3 3 7 0 10 3 4-4 8-1 11-4 3 3 7 1 10 4 4-3 7 0 11-3 3 3 6 1 11 5v19z" fill="#4f7a38" />
          {Array.from({ length: 22 }, (_, i) => (
            <circle key={i} cx={(i * 13) % 64} cy={16 + ((i * 7) % 14)} r="2.2" fill={i % 3 ? '#628f45' : '#3f6630'} />
          ))}
        </g>
      )}
      {kind === 'net' && (
        <g stroke="#3d6b45" strokeWidth=".7" fill="none">
          {Array.from({ length: 14 }, (_, i) => (
            <path key={i} d={`M${-10 + i * 6} 31l14-22M${-10 + i * 6} 9l14 22`} />
          ))}
          <path d="M3 9h58M3 31h58" strokeWidth="1.2" />
          <path d="M6 6v26M58 6v26" stroke="#2f4f35" strokeWidth="2.4" />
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
