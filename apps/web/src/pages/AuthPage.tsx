import { FormEvent, useState } from 'react';

import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { api, type SessionUser } from '../lib/api';

interface AuthPageProps {
  onAuthed: (user: SessionUser) => void;
}

type AuthMode = 'signup' | 'login';

export function AuthPage({ onAuthed }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('[READY] CREATE ACCOUNT OR LOG IN');
  const [busy, setBusy] = useState(false);

  async function withBusy(action: () => Promise<void>) {
    try {
      setBusy(true);
      await action();
    } catch (error) {
      setMessage(`[ERROR] ${(error as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();

    void withBusy(async () => {
      if (mode === 'signup') {
        const signup = await api.signup({ name, email, password });

        // Local/dev-friendly flow: we immediately verify using returned token,
        // then log in so users don't have to click multiple buttons.
        await api.verifyEmail(signup.verificationToken);
        const login = await api.login(email, password);
        onAuthed(login.user);
        setMessage('[ACCOUNT READY] SIGNED IN');
        return;
      }

      const login = await api.login(email, password);
      onAuthed(login.user);
      setMessage('[SIGNED IN]');
    });
  }

  return (
    <section className="panel auth-panel">
      <header className="panel-head">
        <p className="kicker">AUTH</p>
        <h1 className="hero">OFOS</h1>
        <p className="panel-copy">EMAIL-NATIVE AGENT CONTROL PLANE</p>
      </header>

      <div className="status">{message}</div>

      <div className="nav-strip" role="tablist" aria-label="Auth mode">
        <button
          type="button"
          className={`nav-item ${mode === 'signup' ? 'active' : ''}`}
          onClick={() => setMode('signup')}
        >
          SIGN UP
        </button>
        <button
          type="button"
          className={`nav-item ${mode === 'login' ? 'active' : ''}`}
          onClick={() => setMode('login')}
        >
          LOG IN
        </button>
      </div>

      <form className="stack-md" onSubmit={onSubmit}>
        {mode === 'signup' ? (
          <>
            <label className="label" htmlFor="name-input">
              NAME
            </label>
            <Input
              id="name-input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your name"
            />
          </>
        ) : null}

        <label className="label" htmlFor="email-input">
          EMAIL
        </label>
        <Input
          id="email-input"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="owner@example.com"
        />

        <label className="label" htmlFor="password-input">
          PASSWORD
        </label>
        <Input
          id="password-input"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="at least 8 characters"
        />

        <Button type="submit" disabled={busy}>
          {mode === 'signup' ? 'CREATE ACCOUNT' : 'LOG IN'}
        </Button>
      </form>

      {mode === 'signup' ? (
        <p className="label">In local dev, email verification is completed automatically after signup.</p>
      ) : null}
    </section>
  );
}
