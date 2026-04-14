import { useEffect, useMemo, useState } from 'react';

import { Button } from './components/ui/button';
import { api, type SessionUser } from './lib/api';
import { AgentPage } from './pages/AgentPage';
import { AuthPage } from './pages/AuthPage';
import { MemoryPage } from './pages/MemoryPage';
import { SchedulesPage } from './pages/SchedulesPage';
import { ThreadsPage } from './pages/ThreadsPage';

type Tab = 'agent' | 'threads' | 'memory' | 'schedules';

const tabs: Array<{ id: Tab; label: string }> = [
  { id: 'agent', label: 'AGENT' },
  { id: 'threads', label: 'THREADS' },
  { id: 'memory', label: 'MEMORY' },
  { id: 'schedules', label: 'SCHEDULES' },
];

function ControlPlane({ user, onLogout }: { user: SessionUser; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('agent');

  const panel = useMemo(() => {
    if (tab === 'agent') {
      return <AgentPage />;
    }
    if (tab === 'threads') {
      return <ThreadsPage />;
    }
    if (tab === 'memory') {
      return <MemoryPage />;
    }
    return <SchedulesPage />;
  }, [tab]);

  return (
    <main className="app-shell">
      <div className="dot-grid-subtle" aria-hidden="true" />
      <header className="topbar">
        <div>
          <p className="kicker">OFOS CONTROL</p>
          <p className="label">OWNER · {user.email}</p>
        </div>
        <Button variant="outline" onClick={onLogout}>
          LOG OUT
        </Button>
      </header>

      <nav className="nav-strip" aria-label="Primary">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${tab === item.id ? 'active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {panel}
    </main>
  );
}

export function App() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [bootStatus, setBootStatus] = useState('[CHECKING SESSION]');

  useEffect(() => {
    void api
      .session()
      .then((result) => {
        setUser(result.user);
        setBootStatus('[AUTHENTICATED]');
      })
      .catch(() => {
        setBootStatus('[NOT LOGGED IN]');
      });
  }, []);

  function handleLogout() {
    void api.logout().finally(() => {
      setUser(null);
      setBootStatus('[NOT LOGGED IN]');
    });
  }

  return (
    <div className="app-root">
      {!user ? (
        <>
          <p className="boot-status">{bootStatus}</p>
          <AuthPage onAuthed={setUser} />
        </>
      ) : (
        <ControlPlane user={user} onLogout={handleLogout} />
      )}
    </div>
  );
}
