import { FormEvent, useState } from 'react';

import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { api, type SessionUser } from '../lib/api';

interface AuthPageProps {
  onAuthed: (user: SessionUser) => void;
}

export function AuthPage({ onAuthed }: AuthPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verificationToken, setVerificationToken] = useState('');
  const [message, setMessage] = useState('[READY] CREATE OR LOGIN');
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

  function onSubmitSignup(event: FormEvent) {
    event.preventDefault();
    void withBusy(async () => {
      const result = await api.signup(email, password);
      setVerificationToken(result.verificationToken);
      setMessage('[SIGNED UP] VERIFY YOUR EMAIL USING TOKEN BELOW');
    });
  }

  function onSubmitVerify(event: FormEvent) {
    event.preventDefault();
    void withBusy(async () => {
      await api.verifyEmail(verificationToken);
      setMessage('[VERIFIED] YOU CAN LOG IN NOW');
    });
  }

  function onSubmitLogin(event: FormEvent) {
    event.preventDefault();
    void withBusy(async () => {
      const result = await api.login(email, password);
      onAuthed(result.user);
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

      <form className="stack-md" onSubmit={onSubmitSignup}>
        <label className="label" htmlFor="email-input">
          OWNER EMAIL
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
          SIGN UP
        </Button>
      </form>

      <form className="stack-md" onSubmit={onSubmitVerify}>
        <label className="label" htmlFor="verification-input">
          VERIFICATION TOKEN
        </label>
        <Input
          id="verification-input"
          value={verificationToken}
          onChange={(event) => setVerificationToken(event.target.value)}
          placeholder="paste token from signup"
        />
        <Button type="submit" variant="outline" disabled={busy || !verificationToken}>
          VERIFY EMAIL
        </Button>
      </form>

      <form className="stack-md" onSubmit={onSubmitLogin}>
        <Button type="submit" variant="secondary" disabled={busy}>
          LOG IN
        </Button>
      </form>
    </section>
  );
}
