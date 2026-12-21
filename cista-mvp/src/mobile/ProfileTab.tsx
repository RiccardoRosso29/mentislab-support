import { useMemo, useRef, useState } from 'react';
import { REAL_PRODUCTS } from '../model/features';
import { getMarket, MARKETS, setMarket, type Market } from '../model/market';
import { exportAll, importAll, listProjects, storageKB, wipeAll } from '../model/projects';
import { setProfile, useProfile } from '../model/profile';
import { TabHead } from './AppShell';

/** schermata «Profilo»: il tuo nome, i negozi, i dati salvati su questo dispositivo e le informazioni */
export function ProfileTab() {
  const name = useProfile((s) => s.name);
  const [v, setV] = useState(0);
  const projects = useMemo(() => listProjects(), [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const kb = useMemo(() => storageKB(), [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const [msg, setMsg] = useState('');
  const [backup, setBackup] = useState('');
  const [sure, setSure] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const makeBackup = () => {
    const url = URL.createObjectURL(new Blob([exportAll()], { type: 'application/json' }));
    setBackup(url);
  };

  return (
    <div className="h ab-page" data-testid="profile">
      <main className="h-wrap">
        <TabHead title="Profilo" sub="Impostazioni e dati dell’app" />

        <section className="pf-card pf-me">
          <span className="pf-avatar" aria-hidden="true">
            {name ? name.trim()[0].toUpperCase() : '?'}
          </span>
          <label className="pf-name">
            <span>Come ti chiami?</span>
            <input
              defaultValue={name}
              maxLength={40}
              placeholder="Il tuo nome"
              onBlur={(e) => setProfile({ name: e.target.value.trim() || undefined })}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              data-testid="profile-name"
            />
          </label>
        </section>
        <p className="note pf-note">Non serve registrarsi: i progetti, le liste e le impostazioni restano su questo dispositivo, in questo browser.</p>

        {REAL_PRODUCTS && (
          <>
        <h2 className="pf-h">Impostazioni</h2>
        <section className="pf-card">
          <label className="pf-row">
            <span>
              <b>Negozi</b>
              <small>I prodotti e i prezzi del paese scelto</small>
            </span>
            <select
              value={getMarket()}
              onChange={(e) => {
                setMarket(e.target.value as Market);
                location.reload();
              }}
              data-testid="profile-market"
            >
              {(Object.keys(MARKETS) as Market[]).map((m) => (
                <option key={m} value={m}>
                  {MARKETS[m].label}
                </option>
              ))}
            </select>
          </label>
        </section>
          </>
        )}

        <h2 className="pf-h">I tuoi dati</h2>
        <section className="pf-card">
          <div className="pf-row">
            <span>
              <b>
                {projects.length} {projects.length === 1 ? 'progetto' : 'progetti'}
              </b>
              <small data-testid="profile-storage">{kb.toLocaleString('it-IT')} kB usati su questo dispositivo</small>
            </span>
            <a className="pf-link" href="#progetti">
              Vedi
            </a>
          </div>
          <div className="pf-row">
            <span>
              <b>Copia di sicurezza</b>
              <small>Un file con tutti i progetti, da tenere o da aprire su un altro dispositivo</small>
            </span>
            {backup ? (
              <a className="btn small primary" href={backup} download={`cista-progetti-${new Date().toISOString().slice(0, 10)}.json`} data-testid="profile-backup-file">
                Scarica
              </a>
            ) : (
              <button className="btn small" onClick={makeBackup} disabled={!projects.length} data-testid="profile-backup">
                Crea
              </button>
            )}
          </div>
          <div className="pf-row">
            <span>
              <b>Riprendi da una copia</b>
              <small>Aggiunge i progetti del file a quelli che hai già</small>
            </span>
            <button className="btn small" onClick={() => file.current?.click()} data-testid="profile-import">
              Scegli file
            </button>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const k = importAll(await f.text());
                  setMsg(k ? `${k} ${k === 1 ? 'progetto ripreso' : 'progetti ripresi'}.` : 'Nel file non ci sono progetti.');
                } catch {
                  setMsg('Il file non è una copia dei progetti.');
                }
                e.target.value = '';
                setV((x) => x + 1);
              }}
              data-testid="profile-import-file"
            />
          </div>
          {msg && (
            <p className="note pf-msg" role="status">
              {msg}
            </p>
          )}
          <div className="pf-row">
            <span>
              <b>Cancella tutto</b>
              <small>Elimina progetti, liste, nome e impostazioni da questo dispositivo</small>
            </span>
            <button
              className={`btn small ${sure ? 'danger' : 'ghost pf-danger'}`}
              onClick={() => {
                if (!sure) return setSure(true);
                wipeAll();
                setProfile({ name: undefined });
                setSure(false);
                setMsg('Dati cancellati.');
                setV((x) => x + 1);
              }}
              data-testid="profile-wipe"
            >
              {sure ? 'Sì, cancella' : 'Cancella'}
            </button>
          </div>
        </section>

        <h2 className="pf-h">Informazioni</h2>
        <nav className="pf-card pf-links">
          <a href="#come-funziona">Come funziona</a>
          <a href="#come-guadagniamo">Come guadagniamo</a>
          <a href="#privacy">Privacy</a>
          <a href="#render">I miei render</a>
        </nav>
        <p className="note pf-foot">CiSta! · mobili che ci stanno, al centimetro</p>
      </main>
    </div>
  );
}
