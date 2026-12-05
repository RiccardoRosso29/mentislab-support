import type { ReactNode } from 'react';
import { HomeTab } from './MobileHome';
import { ProjectsTab } from './ProjectsTab';
import { ExploreTab } from './ExploreTab';
import { ProfileTab } from './ProfileTab';
import { RenderToasts } from './Renders';

export type AppTab = 'home' | 'progetti' | 'esplora' | 'profilo';

const TABS: { id: AppTab; label: string; icon: ReactNode }[] = [
  { id: 'home', label: 'Home', icon: <path d="M4 11 12 4l8 7v9a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" /> },
  {
    id: 'progetti',
    label: 'Progetti',
    icon: (
      <>
        <path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z" />
      </>
    ),
  },
  {
    id: 'esplora',
    label: 'Esplora',
    icon: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </>
    ),
  },
  {
    id: 'profilo',
    label: 'Profilo',
    icon: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
      </>
    ),
  },
];

/** l'app sul telefono: quattro schermate con la barra in basso, prima di entrare in un progetto */
export default function AppShell({ tab }: { tab: AppTab }) {
  return (
    <div className="ab" data-testid="app-shell">
      <div className="ab-body" key={tab}>
        {tab === 'home' && <HomeTab />}
        {tab === 'progetti' && <ProjectsTab />}
        {tab === 'esplora' && <ExploreTab />}
        {tab === 'profilo' && <ProfileTab />}
      </div>
      <nav className="ab-tabs" aria-label="Sezioni dell’app">
        {TABS.map((t) => (
          <a key={t.id} href={`#${t.id === 'home' ? 'app' : t.id}`} aria-current={tab === t.id ? 'page' : undefined} data-testid={`ab-${t.id}`}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {t.icon}
            </svg>
            {t.label}
          </a>
        ))}
      </nav>
      <RenderToasts />
    </div>
  );
}

/** intestazione delle schermate dell'app: titolo grande e, a destra, un'azione */
export function TabHead({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <header className="ab-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {right}
    </header>
  );
}
