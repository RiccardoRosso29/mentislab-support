import { useMemo } from 'react';
import { useStore } from '../model/store';
import { usageIssues, type Issue } from '../model/usage';

export function useIssues(): Issue[] {
  const project = useStore((s) => s.project);
  return useMemo(() => usageIssues(project), [project]);
}

/**
 * «Ci sta davvero?»: l'elenco di ciò che entra ma non si usa bene (ante che urtano, passaggi stretti, porte
 * che sbattono contro un mobile). Toccando un avviso si seleziona il mobile in pianta.
 */
export default function UsageList({ issues, onPick }: { issues: Issue[]; onPick?: () => void }) {
  const { select } = useStore.getState();
  if (!issues.length)
    return (
      <p className="u-ok" data-testid="usage-ok">
        Tutto si apre e si passa comodi: ante, cassetti, sedie e porte hanno lo spazio che serve.
      </p>
    );
  const rooms = [...new Set(issues.map((i) => i.room ?? ''))];
  return (
    <div className="u-list" data-testid="usage-list">
      <p className="note">Entra tutto, ma qui qualcosa non si usa bene. Tocca un avviso per vedere il mobile.</p>
      {rooms.map((r) => (
        <section key={r}>
          {rooms.length > 1 && <h5>{r || 'Fuori dalle stanze'}</h5>}
          <ul>
            {issues
              .filter((i) => (i.room ?? '') === r)
              .map((i) => (
                <li key={i.id}>
                  <button
                    className={`u-row ${i.level}`}
                    data-testid="usage-row"
                    onClick={() => {
                      if (i.itemId) select({ kind: 'item', id: i.itemId });
                      else if (i.openingId) select({ kind: 'opening', id: i.openingId });
                      onPick?.();
                    }}
                  >
                    <span className="u-dot" aria-hidden="true" />
                    <span>
                      <b>{i.level === 'no' ? 'Da sistemare' : 'Scomodo'}</b>
                      {i.text}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export const issueSummary = (issues: Issue[]) => {
  const no = issues.filter((i) => i.level === 'no').length;
  return no ? `${no} da sistemare` : `${issues.length} scomod${issues.length === 1 ? 'o' : 'i'}`;
};
